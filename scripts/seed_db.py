"""Seed traffic_logs with recent history from data/raw/traffic.csv.

Demo ke liye: CSV ke last 30 din (hourly rows) database me insert karte hain,
timestamps ko current time pe anchor karke (hour-of-day exact preserve).
Isse /logs, /stats, /congestion aur /predict endpoints real data se chalte hain.

Idempotent: purane source='csv' rows delete karke dobara insert karta hai.
Detection/manual rows ko touch nahi karta.
"""
import os
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = PROJECT_ROOT / "backend"

# Backend CWD = backend/ taaki sqlite:///./traffic.db sahi file pe lage
os.chdir(BACKEND_DIR)
sys.path.insert(0, str(BACKEND_DIR))

import pandas as pd
from datetime import timedelta

DAYS = 30
JUNCTION = "1"


def main():
    csv_path = PROJECT_ROOT / "data" / "raw" / "traffic.csv"
    print(f"1. Reading {csv_path} ...", flush=True)
    df = pd.read_csv(csv_path, parse_dates=["date_time"])
    df = df.sort_values("date_time").reset_index(drop=True)
    print(f"   Total rows: {len(df)}", flush=True)

    # Dedupe + hourly reindex: duplicate timestamps aur gaps dono hatao,
    # warna DB history me lag/rolling features tootenge
    df = df.drop_duplicates(subset="date_time", keep="first").reset_index(drop=True)
    df["is_observation"] = True
    full_range = pd.date_range(df["date_time"].min(), df["date_time"].max(), freq="h")
    df = df.set_index("date_time").reindex(full_range)
    df.index.name = "date_time"
    df["is_observation"] = df["is_observation"].fillna(False).astype(bool)
    df["traffic_volume"] = df["traffic_volume"].ffill()
    df["weather_main"] = df["weather_main"].ffill().fillna("Unknown")
    df = df.reset_index()
    print(f"   Deduped + hourly grid: {len(df)} hours ({int(df['is_observation'].sum())} real)", flush=True)

    # Congestion thresholds from real observation hours (consistent split)
    obs = df[df["is_observation"]]
    q25 = obs["traffic_volume"].quantile(0.25)
    q75 = obs["traffic_volume"].quantile(0.75)
    print(f"2. Congestion thresholds: low<= {q25:.0f}, high > {q75:.0f}", flush=True)

    # Last DAYS days of CONTIGUOUS hourly data
    recent = df.tail(DAYS * 24).copy().reset_index(drop=True)
    last_csv_ts = recent["date_time"].iloc[-1]

    # Anchor to current hour: hour-of-day exact preserve, future timestamps nahi
    now_hour = pd.Timestamp.now().floor("h")
    recent["date_time"] = recent["date_time"] + (now_hour - last_csv_ts)
    shift_days = int((now_hour - last_csv_ts).days) % 7
    print(f"3. Shifted {DAYS} days: last CSV ts {last_csv_ts} -> {recent['date_time'].iloc[-1]}", flush=True)
    print(f"   Note: hour-of-day exact; day-of-week shifted by {shift_days} din (mod 7)", flush=True)

    def congestion(v):
        if v <= q25:
            return "low"
        if v > q75:
            return "high"
        return "medium"

    recent["congestion"] = recent["traffic_volume"].apply(congestion)

    from app.database import init_db, SessionLocal
    from app.models import TrafficLog

    init_db()
    db = SessionLocal()
    try:
        deleted = db.query(TrafficLog).filter(TrafficLog.source == "csv").delete()
        db.commit()
        print(f"4. Removed {deleted} old source='csv' rows", flush=True)

        rows = [
            TrafficLog(
                timestamp=row.date_time.to_pydatetime(),
                junction=JUNCTION,
                vehicle_count=int(row.traffic_volume),
                congestion_level=row.congestion,
                source="csv",
                extra_data=f"weather={row.weather_main}" + ("" if row.is_observation else ";ffilled"),
            )
            for row in recent.itertuples()
        ]
        db.add_all(rows)
        db.commit()
        print(f"5. Inserted {len(rows)} rows for junction '{JUNCTION}'", flush=True)

        count = db.query(TrafficLog).filter(TrafficLog.source == "csv").count()
        print(f"   DB count (source=csv): {count}", flush=True)
    finally:
        db.close()

    print("SEED DONE!", flush=True)


if __name__ == "__main__":
    main()
