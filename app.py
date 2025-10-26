# app.py (Final Clean Version for Login-Free Operation)

import os
import random
from flask import Flask, render_template, request, jsonify, redirect, url_for, session
from database import (
    calculate_dashboard_metrics,
    get_all_devices,
    get_device_by_id,
    get_historical_energy_data,
    get_top_consumers,
    # User management functions
    get_all_users,
    add_new_user,
    delete_user_by_id,
    # Device Management Functions (NEW)
    add_new_device,
    delete_device_by_id,
    # Live data update function
    update_live_device_data,
)

# Environment variables load karne ke liye
from dotenv import load_dotenv

load_dotenv()

# --- 1. Initialization ---
app = Flask(__name__)
# Secret key session ke liye zaroori hai (even for mock session data)
app.config["SECRET_KEY"] = os.getenv("SECRET_KEY", "default-very-secret-key-for-dev")


# --- 2. Mock Session Setup (Login Hataane ke baad Zaroori) ---
@app.before_request
def mock_user_session_and_update_data():
    """
    Har request se pehle session set kare aur LIVE device metrics ko update kare.
    """
    if "user_id" not in session:
        session["user_id"] = 1
        session["user_email"] = "admin@solar.com"

    # NEW: Har request se pehle live data update karo
    update_live_device_data()


# --- 3. Render Routes (Templates ko serve karna) ---


@app.route("/")
@app.route("/home")
def home():
    """Default route: Localhost par direct 'index.html' (Home Page) load karega."""
    return render_template("index.html")


@app.route("/dashboard")
def dashboard():
    """Dashboard route: KPI data fetch karke template ko pass karta hai."""
    metrics = calculate_dashboard_metrics()
    return render_template("dashboard.html", **metrics)


@app.route("/contact")
def contact():
    return render_template("contact.html")


@app.route("/historical")
def historical_data():
    return render_template("historical.html")


@app.route("/reports")
def reports():
    return render_template("reports.html")


@app.route("/users")
def user_management():
    return render_template("user_management.html")


@app.route("/about")
def about_us():
    return render_template("about.html")


# --- 4. API Endpoints (JSON) ---
# NOTE: Sabhi APIs se @login_required decorator hata diya gaya hai.


@app.route("/api/metrics", methods=["GET"])
def api_metrics():
    metrics = calculate_dashboard_metrics()
    return jsonify(metrics)


@app.route("/api/devices", methods=["GET"])
def api_devices():
    devices = get_all_devices()
    return jsonify({"devices": devices})


@app.route("/api/device/<int:device_id>", methods=["GET"])
def api_device_detail(device_id):
    device = get_device_by_id(device_id)
    if device:
        return jsonify(device)
    return jsonify({"error": "Device not found"}), 404


@app.route("/api/device/update", methods=["POST"])
def api_device_update():
    data = request.get_json()
    device_id = data.get("device_id")
    new_status = data.get("status")

    # Threshold parameters ko receive karein (Frontend se aate hain)
    max_power_w = data.get("max_power_w")
    max_amperes_a = data.get("max_amperes_a")

    device = get_device_by_id(device_id)
    if not device:
        return jsonify({"error": "Device not found"}), 404

    # 1. Threshold Update (Form Submission se aane wali values ko save karein)
    if max_power_w is not None:
        device["max_power_w"] = float(max_power_w)
    if max_amperes_a is not None:
        device["max_amperes_a"] = float(max_amperes_a)

    # Current values (jo update_live_device_data se aaye honge)
    current_power = device["current_power_w"]
    current_amperes = device["amperes_a"]

    # Check for violation against the new/current threshold
    is_violating = (
        current_power > device["max_power_w"]
        or current_amperes > device["max_amperes_a"]
    )

    # 2. Status Change Logic
    if new_status:
        if new_status == "ON":
            if is_violating:
                # User ne ON karne ki koshish ki, lekin load zyada hai. BLOCK karo.
                return (
                    jsonify(
                        {
                            "error": f"Device {device_id} **Violation!** Load ({current_amperes:.2f}A) exceeds threshold ({device['max_amperes_a']:.2f}A). Cannot turn ON.",
                            "device": device,
                        }
                    ),
                    400,
                )
            else:
                # ON hone ki ijazat hai. Set power.
                device["status"] = "ON"
                # Mock: Agar power 0 thi toh naya power value set karein (initial load)
                if device["current_power_w"] == 0:
                    device["current_power_w"] = random.randint(100, 4000)
                    device["amperes_a"] = round(
                        device["current_power_w"] / device["voltage_v"], 2
                    )

        elif new_status == "OFF":
            # OFF ki ijazat hamesha hai.
            device["status"] = "OFF"
            device["current_power_w"] = 0.00
            device["amperes_a"] = 0.00

    # 3. Auto-Shutdown Check (Agar user ne status nahi badla, lekin data update hua)
    # (Yeh check waise har @before_request mein hona chahiye, but yahan ek baar confirm kar lete hain)
    if device["status"] == "ON" and is_violating:
        # Load automatically badh gaya aur threshold exceed ho gaya. AUTO-SHUTDOWN.
        device["status"] = "OFF"
        device["current_power_w"] = 0.00
        device["amperes_a"] = 0.00
        return jsonify(
            {
                "message": f"Device {device_id} **Auto-Shutdown!** Threshold violated in real-time.",
                "device": device,
            }
        )

    # Normal successful update
    return jsonify(
        {"message": f"Device {device_id} updated successfully", "device": device}
    )


# --- NEW: Device Management APIs ---


@app.route("/api/device/add", methods=["POST"])
def api_add_device():
    data = request.get_json()
    name = data.get("name")
    room = data.get("room")
    # 'is_critical' ko boolean mein parse karein
    is_critical = data.get("is_critical", False)

    if not name or not room:
        return jsonify({"error": "Device Name and Room are required"}), 400

    device_id = add_new_device(name, room, is_critical)

    if device_id:
        return jsonify({"message": "Device added successfully", "id": device_id}), 201

    return jsonify({"error": "Device with this name already exists"}), 409


@app.route("/api/device/delete/<int:device_id>", methods=["DELETE"])
def api_delete_device(device_id):
    success, message = delete_device_by_id(device_id)

    if success:
        return jsonify({"message": message}), 200

    return jsonify({"error": message}), 404


@app.route("/api/users", methods=["GET"])
def api_get_users():
    users = get_all_users()
    return jsonify({"users": users})


@app.route("/api/user/add", methods=["POST"])
def api_add_user():
    data = request.get_json()
    email = data.get("email")
    name = data.get("name", email.split("@")[0])
    password = data.get("password")
    if not email or not password:
        return jsonify({"error": "Email and Password are required"}), 400
    user_id = add_new_user(email, name, password)
    if user_id:
        return jsonify({"message": "User added successfully", "id": user_id}), 201
    return jsonify({"error": "User with this email already exists"}), 409


@app.route("/api/user/delete/<int:user_id>", methods=["DELETE"])
def api_delete_user(user_id):
    success, message = delete_user_by_id(user_id)
    if success:
        return jsonify({"message": message}), 200
    return jsonify({"error": message}), 403


@app.route("/api/history", methods=["GET"])
def api_historical_data():
    history = get_historical_energy_data()
    return jsonify({"history": history})


@app.route("/api/reports/top-consumers", methods=["GET"])
def api_top_consumers():
    top_list = get_top_consumers(limit=5)
    return jsonify({"top_consumers": top_list})


if __name__ == "__main__":
    print("\n--- Starting Master Solar System (Development Mode) ---")
    print("Access the application at: http://127.0.0.1:5000/")
    app.run(debug=True)
