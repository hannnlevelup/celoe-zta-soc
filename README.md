# 🛡️ CeLOE Zero Trust & SOC Anomaly Detection Prototype

> **Dashboard Evaluasi Keamanan & Deteksi Anomali Log LMS CeLOE Telkom University**

Prototipe sistem evaluasi keamanan dan pemantauan ancaman berbasis **Zero Trust Architecture (ZTA)**, **Microsegmentation**, dan **Deteksi Anomali Log** menggunakan algoritma **Isolation Forest** untuk melindungi data mahasiswa pada LMS CeLOE Telkom University.

---

## 📌 Deskripsi Proyek

LMS CeLOE terintegrasi dengan akun SSO iGracias dan Moodle. Pengambilalihan satu akun berisiko tinggi terhadap kerahasiaan data nilai, tugas, dan aktivitas akademik. 

Proyek ini mengimplementasikan tiga pilar keamanan utama:
1. **Zero Trust Access Control:** Verifikasi eksplisit via MFA, Role-Based Access Control (RBAC), serta otorisasi tingkat data.
2. **Network Microsegmentation:** Isolasi komunikasi antarsegmen (pengguna, Moodle, basis data) dengan prinsip *deny by default*.
3. **Log Analytics & Anomaly Detection:** Pemantauan log aktivitas menggunakan algoritma *Isolation Forest* ($s \ge 0.62$) untuk memilah perilaku normal dan mencurigakan secara otomatis.

---

## 🚀 Fitur Utama

- **Real-time Anomaly Detection:** Deteksi otomatis pengambilalihan akun dosen, login tidak biasa, dan unduh berkas massal.
- **Security Dashboard:** Visualisasi statistik log, skor anomali, serta status alert untuk administrator keamanan.
- **Contextual Access Policy:** Pengujian aturan akses berbasis peran (Mahasiswa, Dosen, Staf LAK, Admin).
- **Risk & Alert Review Flow:** Alur verifikasi MFA tambahan saat terdeteksi aktivitas berisiko tinggi.

---

## 🛠️ Tech Stack

### Backend
![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Scikit--Learn](https://img.shields.io/badge/scikit_learn-F7931E?style=for-the-badge&logo=scikit-learn&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)

### Frontend
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)

---

## 📊 Hasil Evaluasi & Model (Simulasi Log)

Hasil simulasi model **Isolation Forest** pada 10.287 observasi log dummy:

| Metrik Evaluasi | Nilai |
| :--- | :--- |
| **AUC (Area Under ROC)** | `0.993` |
| **Precision** | `57.3%` |
| **Recall** | `65.6%` |
| **F1-Score** | `61.1%` |
| **False-Positive Rate** | `0.43%` |

> *Catatan: Model mendeteksi 100% skenario pencurian akun dosen dan login tidak biasa.*

---

## 📁 Struktur Folder

```text
celoe-zta-soc/
├── backend/
│   ├── Dockerfile
│   ├── main.py
│   └── requirements.txt
└── frontend/
    ├── src/
    ├── public/
    ├── tailwind.config.js
    ├── vite.config.js
    └── package.json
