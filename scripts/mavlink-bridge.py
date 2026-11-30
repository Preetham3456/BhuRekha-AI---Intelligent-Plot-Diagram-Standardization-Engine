"""
Standalone ArduPilot SITL -> BhuRekha AI MAVLink Bridge.

Usage:
  1. Start ArduPilot SITL (e.g. `sim_vehicle.py -v ArduCopter --console`)
  2. Install dependencies: `pip install pymavlink requests`
  3. Run this bridge: `python scripts/mavlink-bridge.py`
"""

import os
import time
import requests
from pymavlink import mavutil

MAVLINK_CONN = os.environ.get("MAVLINK_CONN", "udp:127.0.0.1:14550")
TARGET_URL = os.environ.get("BHUREKHA_URL", "http://localhost:3000/api/hardware/mavlink-ingest")
SESSION_ID = os.environ.get("BHUREKHA_SESSION_ID", "")


def main() -> None:
    if not SESSION_ID:
        raise SystemExit("Set BHUREKHA_SESSION_ID to the session shown on the Sensor & Telemetry Testing page.")
    print(f"Connecting to MAVLink stream at {MAVLINK_CONN}...")
    master = mavutil.mavlink_connection(MAVLINK_CONN)
    master.wait_heartbeat()
    print(f"Heartbeat received (system {master.target_system}, component {master.target_component})")

    battery_pct = 100
    groundspeed = 0.0
    mode = "GUIDED"

    while True:
        msg = master.recv_match(
            type=["GLOBAL_POSITION_INT", "VFR_HUD", "SYS_STATUS", "HEARTBEAT"],
            blocking=True,
            timeout=2.0,
        )
        if msg is None:
            continue

        mtype = msg.get_type()
        if mtype == "VFR_HUD":
            groundspeed = round(float(msg.groundspeed), 2)
        elif mtype == "SYS_STATUS" and msg.battery_remaining >= 0:
            battery_pct = int(msg.battery_remaining)
        elif mtype == "HEARTBEAT":
            mode = mavutil.mode_string_v10(msg) or mode
        elif mtype == "GLOBAL_POSITION_INT":
            payload = {
                "sessionId": SESSION_ID,
                "lat": msg.lat / 1e7,
                "lng": msg.lon / 1e7,
                "alt": round(msg.alt / 1000.0, 2),
                "relativeAlt": round(msg.relative_alt / 1000.0, 2),
                "heading": round((msg.hdg / 100.0) if msg.hdg != 65535 else 0.0, 1),
                "groundspeed": groundspeed,
                "batteryPct": battery_pct,
                "mode": mode,
                "source": "ardupilot-sitl",
            }
            try:
                res = requests.post(TARGET_URL, json=payload, timeout=2.0)
                print(f"POST {res.status_code}: {payload['lat']:.6f}, {payload['lng']:.6f} alt={payload['relativeAlt']}m")
            except requests.RequestException as exc:
                print(f"Post failed: {exc}")
            time.sleep(0.5)


if __name__ == "__main__":
    main()
