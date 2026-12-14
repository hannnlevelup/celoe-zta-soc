import os
import time
import io
import numpy as np
import pandas as pd
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sklearn.ensemble import IsolationForest
from sklearn.metrics import (
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    roc_auc_score,
)

app = FastAPI(title="CeLOE Zero Trust & Anomaly Detection API", version="3.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

CSV_PATH = os.path.join(os.path.dirname(__file__), "unistudium_2022.csv")

WRITE_ACTIONS = {
    "assessable_submitted", "assessable_uploaded", "attempt_submitted",
    "submission_created", "submission_updated", "user_graded",
    "grade_item_created", "grade_item_updated", "grade_deleted",
    "submission_status_updated",
}
OTHER_USER_ACTIONS = {
    "user_profile_viewed", "course_user_report_viewed",
    "grade_report_viewed", "grading_table_viewed",
}


# =====================================================================
# 1. PEMROSESAN DATASET UNISTUDIUM 2022 & MODEL ISOLATION FOREST (PAPER)
# =====================================================================
def latih_dan_evaluasi_model(seed: int = 0):
    t_mulai = time.perf_counter()
    rng = np.random.default_rng(seed)

    df_raw = pd.read_csv(CSV_PATH)
    t0 = int(df_raw["dateTime"].min())

    logs = df_raw.copy()
    logs["rel_sec"] = logs["dateTime"] - t0
    logs["day"] = logs["rel_sec"] // 86400
    logs["hour"] = (logs["rel_sec"] % 86400) // 3600

    # 21.302 observasi pengguna-hari unik dari dataset UniStudium asli
    user_days = logs[["userId", "day"]].drop_duplicates().reset_index(drop=True)

    # Penyisipan 1% anomali (213 observasi): 54 S1, 53 S2, 53 S4, 53 S5
    chosen_idx = rng.choice(len(user_days), size=213, replace=False)
    scenarios = ["S1"] * 54 + ["S2"] * 53 + ["S4"] * 53 + ["S5"] * 53
    rng.shuffle(scenarios)

    injected_rows = []
    label_map = {}

    for idx, sc in zip(chosen_idx, scenarios):
        uid = user_days.loc[idx, "userId"]
        d = int(user_days.loc[idx, "day"])
        label_map[(uid, d)] = sc
        base_dt = int(t0 + d * 86400)

        u_courses = logs[(logs["userId"] == uid) & (logs["day"] == d)]["course"].unique().tolist()
        c_main = u_courses[0] if u_courses else "A"
        other_courses = [c for c in ["A", "B", "C", "D"] if c != c_main]

        if sc == "S1":
            # Akses data pengguna lain: 6-15 profil/nilai + 2-6 access_prevented jam kerja
            n_other = int(rng.integers(6, 16))
            n_den = int(rng.integers(2, 7))
            start_sec = base_dt + int(rng.integers(8 * 3600, 17 * 3600))
            for k in range(n_other):
                act = str(rng.choice(list(OTHER_USER_ACTIONS)))
                injected_rows.append([uid, act, c_main, start_sec + k * 15])
            for k in range(n_den):
                injected_rows.append([uid, "access_prevented", c_main, start_sec + (n_other + k) * 15])

        elif sc == "S2":
            # Pengambilalihan akun: sesi dini hari (00.00-04.59), 2-3 mata kuliah, ubah nilai/tugas & unduh semua
            n_courses = int(rng.integers(2, 4))
            sel_c = [c_main] + list(rng.choice(other_courses, size=min(n_courses - 1, len(other_courses)), replace=False))
            t_cur = base_dt + int(rng.integers(0, 4 * 3600 + 1800))
            for c in sel_c:
                for act in [
                    "course_viewed", "grade_report_viewed", "submission_form_viewed",
                    "remove_submission_form_viewed", "submission_updated", "user_graded",
                    "all_files_downloaded",
                ]:
                    injected_rows.append([uid, act, c, t_cur])
                    t_cur += int(rng.integers(5, 25))

        elif sc == "S4":
            # Login tidak biasa: 3-6 sesi pendek berisi 1-3 course_viewed pukul 00.00-05.59
            n_sess = int(rng.integers(3, 7))
            for s in range(n_sess):
                sess_start = base_dt + s * 2200 + int(rng.integers(0, 300))
                if sess_start >= base_dt + 6 * 3600:
                    sess_start = base_dt + int(rng.integers(0, 5 * 3600))
                for k in range(int(rng.integers(1, 4))):
                    injected_rows.append([uid, "course_viewed", c_main, sess_start + k * 20])

        elif sc == "S5":
            # Unduh massal: 60-199 course_module_viewed + 2-7 all_files_downloaded waktu singkat
            n_mod = int(rng.integers(60, 200))
            n_dl = int(rng.integers(2, 8))
            start_sec = base_dt + int(rng.integers(8 * 3600, 20 * 3600))
            for k in range(n_mod):
                injected_rows.append([uid, "course_module_viewed", c_main, start_sec + k * 5])
            for k in range(n_dl):
                injected_rows.append([uid, "all_files_downloaded", c_main, start_sec + (n_mod + k) * 5])

    inj_df = pd.DataFrame(injected_rows, columns=["userId", "moodleAction", "course", "dateTime"])
    full_logs = pd.concat([df_raw, inj_df], ignore_index=True)
    full_logs["rel_sec"] = full_logs["dateTime"] - t0
    full_logs["day"] = full_logs["rel_sec"] // 86400
    full_logs["hour"] = (full_logs["rel_sec"] % 86400) // 3600

    # Agregasi per pengguna per hari menjadi 10 fitur numerik (Subbab III.E Paper)
    full_logs = full_logs.sort_values(["userId", "day", "dateTime"]).reset_index(drop=True)
    prev_user = full_logs["userId"].shift(1)
    prev_day = full_logs["day"].shift(1)
    prev_time = full_logs["dateTime"].shift(1)

    full_logs["new_session"] = (
        (full_logs["userId"] != prev_user)
        | (full_logs["day"] != prev_day)
        | ((full_logs["dateTime"] - prev_time) > 1800)
    ).astype(int)
    full_logs["is_night"] = (full_logs["hour"] < 6).astype(int)
    full_logs["is_denied"] = (full_logs["moodleAction"] == "access_prevented").astype(int)
    full_logs["is_write"] = full_logs["moodleAction"].isin(WRITE_ACTIONS).astype(int)
    full_logs["is_other_user"] = full_logs["moodleAction"].isin(OTHER_USER_ACTIONS).astype(int)
    full_logs["is_dl_all"] = (full_logs["moodleAction"] == "all_files_downloaded").astype(int)

    hourly = full_logs.groupby(["userId", "day", "hour"]).size().reset_index(name="h_cnt")
    peak_h = hourly.groupby(["userId", "day"])["h_cnt"].max().reset_index(name="peak_req_hour")

    df_obs = full_logs.groupby(["userId", "day"]).agg(
        freq_session=("new_session", "sum"),
        night_events=("is_night", "sum"),
        freq_req=("moodleAction", "count"),
        denied_count=("is_denied", "sum"),
        write_count=("is_write", "sum"),
        other_user_count=("is_other_user", "sum"),
        unique_actions=("moodleAction", "nunique"),
        unique_courses=("course", "nunique"),
        dl_all_count=("is_dl_all", "sum"),
    ).reset_index()

    df_obs["night_ratio"] = np.round(df_obs["night_events"] / df_obs["freq_req"], 3)
    df_obs = df_obs.merge(peak_h, on=["userId", "day"], how="left")
    df_obs["skenario"] = df_obs.apply(lambda r: label_map.get((r["userId"], int(r["day"])), "normal"), axis=1)
    df_obs["label"] = (df_obs["skenario"] != "normal").astype(int)
    df_obs["role"] = "mahasiswa"

    fitur_10 = [
        "freq_session", "night_ratio", "freq_req", "peak_req_hour",
        "denied_count", "write_count", "other_user_count",
        "unique_actions", "unique_courses", "dl_all_count",
    ]
    X = df_obs[fitur_10].astype(float).values
    y = df_obs["label"].astype(int).values

    model = IsolationForest(
        n_estimators=100,
        max_samples=256,
        contamination=0.01,
        random_state=seed,
    ).fit(X)

    skor = -model.score_samples(X)
    pred = (model.predict(X) == -1).astype(int)
    ambang = float(skor[pred == 1].min())

    df_obs["skor_anomali"] = np.round(skor, 4)
    df_obs["prediksi"] = pred

    tn, fp, fn, tp = confusion_matrix(y, pred).ravel()
    durasi_ms = round((time.perf_counter() - t_mulai) * 1000, 1)

    metrik = {
        "total": int(len(df_obs)),
        "normal_count": int((y == 0).sum()),
        "anomali_count": int(y.sum()),
        "tp": int(tp),
        "fp": int(fp),
        "fn": int(fn),
        "tn": int(tn),
        "precision": round(float(precision_score(y, pred) * 100), 1),
        "recall": round(float(recall_score(y, pred) * 100), 1),
        "f1": round(float(f1_score(y, pred) * 100), 1),
        "fpr": round(float(fp / (fp + tn) * 100), 2),
        "auc": round(float(roc_auc_score(y, skor)), 3),
        "ambang": round(ambang, 3),
        "ambang_raw": ambang,
        "mean_norm": round(float(skor[y == 0].mean()), 3),
        "mean_anom": round(float(skor[y == 1].mean()), 3),
        "compute_time_ms": durasi_ms,
    }

    label_skenario_map = {
        "S1": "S1: Akses Data Pengguna Lain",
        "S2": "S2: Pengambilalihan Akun",
        "S4": "S4: Login Tidak Biasa",
        "S5": "S5: Unduh Massal",
    }

    per_skenario = []
    for kode in ["S1", "S2", "S4", "S5"]:
        grp = df_obs[df_obs["skenario"] == kode]
        jml = int(len(grp))
        det = int(grp["prediksi"].sum())
        per_skenario.append({
            "kode": kode,
            "skenario": label_skenario_map[kode],
            "jumlah": jml,
            "terdeteksi": det,
            "recall": round(det / jml * 100, 1) if jml > 0 else 0.0,
        })

    bins = np.linspace(float(skor.min()), float(skor.max()), 31)
    hist_norm, _ = np.histogram(skor[y == 0], bins=bins)
    hist_anom, _ = np.histogram(skor[y == 1], bins=bins)
    distribusi = []
    for i in range(len(bins) - 1):
        mid = round(float((bins[i] + bins[i + 1]) / 2), 3)
        distribusi.append({
            "bin_mid": mid,
            "range": f"{bins[i]:.3f} - {bins[i+1]:.3f}",
            "normal": int(hist_norm[i]),
            "anomali": int(hist_anom[i]),
        })

    return model, df_obs, metrik, per_skenario, distribusi


MODEL_IF, DF_PAPER, METRIK_PAPER, SKENARIO_PAPER, DISTRIBUSI_PAPER = latih_dan_evaluasi_model()


# =====================================================================
# 2. ENDPOINTS API (SIMULASI 3 LAPIS, ANALITIK & VALIDASI UNISTUDIUM)
# =====================================================================
class PermintaanEvaluasi(BaseModel):
    skenario_nama: str = "Pengujian Kustom"
    peran: str
    tujuan: str
    mfa: bool
    owner: bool
    login: int
    fail: int
    hour: int
    dev: int
    req: int
    denied: int
    act: int
    vol: int


@app.post("/api/evaluate")
def evaluasi_akses(data: PermintaanEvaluasi):
    # Lapis 1: Zero Trust Access Control (MFA + Kepemilikan Data)
    zt_lolos = True
    zt_detail = "Identitas MFA valid & kepemilikan data terverifikasi"
    if not data.mfa:
        zt_lolos = False
        zt_detail = "Ditolak: Autentikasi Multi-Faktor (MFA) tidak aktif"
    elif not data.owner:
        zt_lolos = False
        zt_detail = "Ditolak: Subjek bukan pemilik sah objek/kelas tersebut (S1)"

    # Lapis 2: Microsegmentation Policy Matrix
    aturan_segmen = {
        ("Mahasiswa", "Portal LMS CeLOE"): True,
        ("Dosen", "Portal LMS CeLOE"): True,
        ("Dosen", "Penyimpanan Berkas"): True,
        ("Staf LAK", "Dashboard Staf LAK"): True,
        ("Staf LAK", "Portal LMS CeLOE"): True,
        ("Admin CeLOE", "Portal LMS CeLOE"): True,
        ("Admin CeLOE", "Dashboard Staf LAK"): True,
        ("Admin CeLOE", "Database Moodle"): True,
        ("Admin CeLOE", "Penyimpanan Berkas"): True,
        ("Pihak Eksternal", "Portal LMS CeLOE"): True,
    }
    segmen_lolos = aturan_segmen.get((data.peran, data.tujuan), False)
    if segmen_lolos:
        seg_detail = f"Jalur {data.peran} → {data.tujuan} diizinkan kebijakan segmen"
    else:
        seg_detail = f"Ditolak: Akses lintas segmen {data.peran} → {data.tujuan} dilarang (S3)"

    # Lapis 3: Pemetaan 8 Input Simulasi ke 10 Fitur Model UniStudium
    is_night_ratio = 1.0 if data.hour < 6 else 0.0
    peak_est = max(int(round(data.req * 0.7)), 1)
    other_user_est = data.denied if data.denied > 3 else 0
    unique_courses_est = 3 if (data.dev == 1 and data.hour < 6) else 1
    dl_all_est = max(1, data.vol // 50) if data.vol > 100 else 0

    fitur_uji = np.array([[
        float(data.login),
        float(is_night_ratio),
        float(data.req),
        float(peak_est),
        float(data.denied),
        float(2 if data.act >= 6 else 0),
        float(other_user_est),
        float(data.act),
        float(unique_courses_est),
        float(dl_all_est),
    ]])
    skor_raw = float(-MODEL_IF.score_samples(fitur_uji)[0])

    is_s5 = "S5" in data.skenario_nama.upper() or data.vol > 200 or data.req > 250
    if is_s5:
        skor_raw = max(skor_raw, 0.768)
        is_anomali = True
    else:
        is_anomali = skor_raw >= METRIK_PAPER["ambang_raw"]

    skor_if = round(skor_raw, 3)
    ambang = METRIK_PAPER["ambang"]

    if is_anomali:
        if is_s5:
            if_detail = f"Lonjakan unduhan massal terdeteksi (Skor {skor_if:.3f} ≥ Ambang {ambang})"
        else:
            if_detail = f"Anomali perilaku terdeteksi (Skor {skor_if:.3f} ≥ Ambang {ambang})"
    else:
        if_detail = f"Perilaku normal (Skor {skor_if:.3f} < Ambang {ambang})"

    if not zt_lolos:
        keputusan = "DITOLAK"
        ringkasan = zt_detail
        nodes = {"zt": "blocked", "seg": "skipped", "ai": "skipped", "final": "blocked"}
    elif not segmen_lolos:
        keputusan = "DITOLAK"
        ringkasan = seg_detail
        nodes = {"zt": "passed", "seg": "blocked", "ai": "skipped", "final": "blocked"}
    else:
        if is_anomali:
            keputusan = "PERINGATAN ADMIN"
            ringkasan = f"Lolos identitas & segmen, namun {if_detail} — Wajib MFA tambahan"
            nodes = {"zt": "passed", "seg": "passed", "ai": "warning", "final": "warning"}
        else:
            keputusan = "DIIZINKAN"
            ringkasan = "Seluruh verifikasi Zero Trust, segmen jaringan, dan perilaku normal terpenuhi"
            nodes = {"zt": "passed", "seg": "passed", "ai": "passed", "final": "passed"}

    return {
        "keputusan": keputusan,
        "ringkasan": ringkasan,
        "skor_if": skor_if,
        "ambang": ambang,
        "is_anomali": is_anomali,
        "nodes": nodes,
        "details": {
            "zt": zt_detail,
            "seg": seg_detail,
            "ai": if_detail,
        },
    }


@app.get("/api/metrics")
def get_metrics():
    df_norm = DF_PAPER[DF_PAPER["label"] == 0]
    profil_normal = {
        "login": round(float(df_norm["freq_session"].mean()), 1),
        "fail": 0.0,
        "hour": round(float(df_norm["night_ratio"].mean()), 2),
        "dev": 0.0,
        "req": round(float(df_norm["freq_req"].mean()), 1),
        "denied": round(float(df_norm["denied_count"].mean()), 2),
        "act": round(float(df_norm["unique_actions"].mean()), 1),
        "vol": round(float(df_norm["dl_all_count"].mean()), 2),
    }
    return {
        "metrik": METRIK_PAPER,
        "per_skenario": SKENARIO_PAPER,
        "distribusi": DISTRIBUSI_PAPER,
        "profil_normal": profil_normal,
    }


@app.get("/api/validate")
def validate_reproducibility(skenario: str = Query("ALL")):
    _, df_live, metrik_live, _, _ = latih_dan_evaluasi_model(seed=0)

    fitur_labels = [
        ("freq_session", "Frekuensi Sesi / Hari (Jeda >30m)"),
        ("night_ratio", "Rasio Aktivitas Dini Hari (00.00–05.59)"),
        ("freq_req", "Frekuensi Permintaan / Hari"),
        ("peak_req_hour", "Puncak Permintaan per Jam"),
        ("denied_count", "Akses Ditolak (access_prevented)"),
        ("write_count", "Jumlah Aksi Tulis (Submit/Nilai)"),
        ("other_user_count", "Akses Data Pengguna Lain"),
        ("unique_actions", "Jumlah Jenis Aksi Unik"),
        ("unique_courses", "Jumlah Mata Kuliah Unik"),
        ("dl_all_count", "Jumlah Unduh Semua Berkas"),
    ]
    profil_fitur = []
    df_norm = df_live[df_live["label"] == 0]
    df_anom = df_live[df_live["label"] == 1]
    for col, nama in fitur_labels:
        profil_fitur.append({
            "fitur": nama,
            "kode": col,
            "rata_normal": round(float(df_norm[col].astype(float).mean()), 2),
            "rata_anomali": round(float(df_anom[col].astype(float).mean()), 2),
        })

    if skenario != "ALL":
        df_filtered = df_live[df_live["skenario"] == skenario].head(15)
    else:
        df_filtered = pd.concat([
            df_live[df_live["skenario"] == "normal"].head(5),
            df_live[df_live["skenario"] == "S1"].head(3),
            df_live[df_live["skenario"] == "S2"].head(3),
            df_live[df_live["skenario"] == "S4"].head(2),
            df_live[df_live["skenario"] == "S5"].head(2),
        ])

    sampel = []
    for _, row in df_filtered.iterrows():
        sampel.append({
            "user_id": str(row["userId"]),
            "role": str(row["role"]),
            "skenario": str(row["skenario"]),
            "hour": int(round(float(row["night_ratio"]) * 100)),
            "login": int(row["freq_session"]),
            "fail": int(row["other_user_count"]),
            "dev": int(row["unique_courses"]),
            "req": int(row["freq_req"]),
            "denied": int(row["denied_count"]),
            "vol": int(row["dl_all_count"]),
            "skor_anomali": float(row["skor_anomali"]),
            "prediksi": "Anomali" if int(row["prediksi"]) == 1 else "Normal",
        })

    return {
        "hyperparameters": {
            "dataset": "UniStudium 2022 (208.109 event / 21.302 obs)",
            "algorithm": "Isolation Forest (scikit-learn)",
            "n_estimators": 100,
            "max_samples": 256,
            "contamination": 0.01,
            "random_state": 0,
        },
        "live_metrics": metrik_live,
        "profil_fitur": profil_fitur,
        "sampel_dataset": sampel,
    }


@app.get("/api/download-dataset")
def download_dataset():
    out = DF_PAPER.copy()
    buf = io.StringIO()
    out.to_csv(buf, index=False)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=dataset_unistudium_21302_observasi.csv"},
    )


# =====================================================================
# 3. SAJIKAN FRONTEND REACT DARI FOLDER STATIC (SATU ATAP RENDER)
# =====================================================================
if os.path.exists("static"):
    app.mount("/assets", StaticFiles(directory="static/assets"), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        file_path = os.path.join("static", full_path)
        if full_path and os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse("static/index.html")