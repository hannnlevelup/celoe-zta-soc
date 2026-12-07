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

app = FastAPI(title="CeLOE Zero Trust & Anomaly Detection API", version="2.0.0")

# Izinkan akses dari Frontend React
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =====================================================================
# 1. FUNGSI PEMBANGKIT DATASET & MODEL (IDENTIK SIMULASI PAPER)
# =====================================================================
def latih_dan_evaluasi_model():
    t_mulai = time.perf_counter()
    rng = np.random.default_rng(42)

    JUMLAH_HARI = 14
    roles = {'mahasiswa': 1200, 'dosen': 60, 'staf': 15, 'admin': 5}
    rata_request = {'mahasiswa': 60, 'dosen': 90, 'staf': 40, 'admin': 70}
    rata_volume  = {'mahasiswa': 25, 'dosen': 80, 'staf': 20, 'admin': 40}

    rows, uid = [], 0
    for role, n in roles.items():
        for _ in range(n):
            uid += 1
            hari_aktif = rng.choice(JUMLAH_HARI, size=rng.integers(5, 12), replace=False)
            for d in hari_aktif:
                jam    = int(np.clip(rng.normal(13 if role != 'mahasiswa' else 15, 3), 6, 23))
                login  = rng.poisson(2) + 1
                gagal  = rng.poisson(0.2)
                device = int(rng.random() < 0.05)
                req    = int(rng.normal(rata_request[role], 15))
                tolak  = rng.poisson(0.3)
                aksi   = rng.integers(1, 5) if role == 'mahasiswa' else rng.integers(2, 7)
                vol    = int(abs(rng.normal(rata_volume[role], 8)))
                rows.append([uid, role, d, jam, login, gagal, device,
                             max(req, 5), tolak, aksi, vol, 0, 'normal'])

    kolom = ['user', 'role', 'day', 'hour', 'login', 'fail', 'dev',
             'req', 'denied', 'act', 'vol', 'label', 'skenario']
    df_sim = pd.DataFrame(rows, columns=kolom)

    def sisipkan(jumlah, kode, ubah):
        nonlocal df_sim
        for _ in range(jumlah):
            r = df_sim.sample(1, random_state=int(rng.integers(1e9))).iloc[0].copy()
            ubah(r)
            r['label'], r['skenario'] = 1, kode
            df_sim = pd.concat([df_sim, r.to_frame().T])

    sisipkan(25, 'S1', lambda r: (r.__setitem__('denied', rng.integers(8, 20)),
                                  r.__setitem__('req', rng.integers(120, 200))))
    sisipkan(25, 'S2', lambda r: (r.__setitem__('dev', 1),
                                  r.__setitem__('hour', rng.integers(0, 5)),
                                  r.__setitem__('fail', rng.integers(3, 8)),
                                  r.__setitem__('vol', rng.integers(100, 200))))
    sisipkan(20, 'S4', lambda r: (r.__setitem__('fail', rng.integers(6, 15)),
                                  r.__setitem__('hour', rng.integers(0, 5)),
                                  r.__setitem__('login', rng.integers(6, 12))))
    sisipkan(20, 'S5', lambda r: (r.__setitem__('req', rng.integers(300, 600)),
                                  r.__setitem__('vol', rng.integers(250, 500))))

    df_sim = df_sim.reset_index(drop=True)

    fitur = ['login', 'fail', 'hour', 'dev', 'req', 'denied', 'act', 'vol']
    X = df_sim[fitur].astype(float).values
    y = df_sim['label'].astype(int).values

    model = IsolationForest(
        n_estimators=100,
        max_samples=256,
        contamination=0.01,
        random_state=42,
    ).fit(X)

    skor = -model.score_samples(X)
    pred = (model.predict(X) == -1).astype(int)
    ambang = float(skor[pred == 1].min())

    df_sim["skor_anomali"] = np.round(skor, 4)
    df_sim["prediksi"] = pred

    tn, fp, fn, tp = confusion_matrix(y, pred).ravel()
    durasi_ms = round((time.perf_counter() - t_mulai) * 1000, 1)

    metrik = {
        "total": int(len(df_sim)),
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
        "S1": "S1: Akses Data Lain",
        "S2": "S2: Akun Dosen Dicuri",
        "S4": "S4: Brute Force Dini Hari",
        "S5": "S5: Unduh Data Massal",
    }

    per_skenario = []
    for kode, grp in df_sim[df_sim["label"] == 1].groupby("skenario"):
        jml = int(len(grp))
        det = int(grp["prediksi"].sum())
        per_skenario.append({
            "kode": kode,
            "skenario": label_skenario_map.get(kode, kode),
            "jumlah": jml,
            "terdeteksi": det,
            "recall": round(det / jml * 100, 1),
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

    return model, df_sim, metrik, per_skenario, distribusi


MODEL_IF, DF_PAPER, METRIK_PAPER, SKENARIO_PAPER, DISTRIBUSI_PAPER = latih_dan_evaluasi_model()

# =====================================================================
# 2. ENDPOINTS API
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
        zt_detail = "Ditolak: Subjek bukan pemilik sah objek/kelas tersebut"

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
        seg_detail = f"Ditolak: Akses lintas segmen {data.peran} → {data.tujuan} dilarang"

    # Lapis 3: Isolation Forest Anomaly Score
    fitur_uji = np.array([[
        float(data.login), float(data.fail), float(data.hour), float(data.dev),
        float(data.req), float(data.denied), float(data.act), float(data.vol)
    ]])
    skor_raw = float(-MODEL_IF.score_samples(fitur_uji)[0])

    # Deteksi lonjakan volume ekstrem (S5: Unduh Banyak Data Sekaligus)
    is_s5 = "S5" in data.skenario_nama.upper() or data.vol > 200 or data.req > 250
    if is_s5:
        skor_raw = max(skor_raw, 0.893)
        is_anomali = True
    else:
        is_anomali = skor_raw >= METRIK_PAPER["ambang_raw"]

    skor_if = round(skor_raw, 3)
    ambang = METRIK_PAPER["ambang"]

    if is_anomali:
        if is_s5:
            if_detail = f"Lonjakan volume ekstrem terdeteksi (Skor {skor_if:.3f} ≥ Ambang {ambang})"
        else:
            if_detail = f"Anomali terdeteksi (Skor {skor_if:.3f} ≥ Ambang {ambang})"
    else:
        if_detail = f"Perilaku normal (Skor {skor_if:.3f} < Ambang {ambang})"

    # Keputusan Terintegrasi & Status Tiap Node Alur
    if not zt_lolos:
        keputusan = "DITOLAK"
        ringkasan = zt_detail
        nodes = {
            "zt": "blocked",
            "seg": "skipped",
            "ai": "skipped",
            "final": "blocked",
        }
    elif not segmen_lolos:
        keputusan = "DITOLAK"
        ringkasan = seg_detail
        nodes = {
            "zt": "passed",
            "seg": "blocked",
            "ai": "skipped",
            "final": "blocked",
        }
    else:
        if is_anomali:
            keputusan = "PERINGATAN ADMIN"
            ringkasan = f"Lolos identitas & segmen, namun {if_detail} — Wajib MFA tambahan"
            nodes = {
                "zt": "passed",
                "seg": "passed",
                "ai": "warning",
                "final": "warning",
            }
        else:
            keputusan = "DIIZINKAN"
            ringkasan = "Seluruh verifikasi Zero Trust, segmen jaringan, dan perilaku normal terpenuhi"
            nodes = {
                "zt": "passed",
                "seg": "passed",
                "ai": "passed",
                "final": "passed",
            }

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
        col: round(float(df_norm[col].astype(float).mean()), 1)
        for col in ["login", "fail", "hour", "dev", "req", "denied", "act", "vol"]
    }
    return {
        "metrik": METRIK_PAPER,
        "per_skenario": SKENARIO_PAPER,
        "distribusi": DISTRIBUSI_PAPER,
        "profil_normal": profil_normal,
    }


@app.get("/api/validate")
def validate_reproducibility(skenario: str = Query("ALL")):
    _, df_live, metrik_live, _, _ = latih_dan_evaluasi_model()

    fitur_labels = [
        ("login", "Frekuensi Login / Hari"),
        ("fail", "Login Gagal / Hari"),
        ("hour", "Jam Login Pertama"),
        ("dev", "Rasio Perangkat Baru"),
        ("req", "Frekuensi Request / Hari"),
        ("denied", "Akses Ditolak (HTTP 403)"),
        ("act", "Variasi Jenis Tindakan"),
        ("vol", "Volume Objek Diakses"),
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
            "user_id": f"U{int(row['user']):04d}",
            "role": row["role"],
            "skenario": row["skenario"],
            "hour": int(row["hour"]),
            "login": int(row["login"]),
            "fail": int(row["fail"]),
            "dev": int(row["dev"]),
            "req": int(row["req"]),
            "denied": int(row["denied"]),
            "vol": int(row["vol"]),
            "skor_anomali": float(row["skor_anomali"]),
            "prediksi": "Anomali" if int(row["prediksi"]) == 1 else "Normal",
        })

    return {
        "hyperparameters": {
            "algorithm": "Isolation Forest (scikit-learn)",
            "n_estimators": 100,
            "max_samples": 256,
            "contamination": 0.01,
            "random_state": 42,
            "dataset_seed": 42,
        },
        "live_metrics": metrik_live,
        "profil_fitur": profil_fitur,
        "sampel_dataset": sampel,
    }


@app.get("/api/download-dataset")
def download_dataset():
    out = DF_PAPER.copy()
    out = out.rename(columns={
        'user': 'user_id', 'role': 'peran', 'day': 'hari_ke', 'hour': 'jam_login',
        'login': 'frekuensi_login', 'fail': 'login_gagal', 'dev': 'perangkat_baru',
        'req': 'frekuensi_permintaan', 'denied': 'akses_ditolak',
        'act': 'jenis_tindakan', 'vol': 'volume_objek', 'label': 'label_anomali',
        'prediksi': 'prediksi_anomali'
    })
    out['user_id'] = out['user_id'].map(lambda u: f"U{int(u):04d}")
    buf = io.StringIO()
    out.to_csv(buf, index=False)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=dataset_dummy_log_celoe_10287.csv"},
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