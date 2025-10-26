# database.py

import random
from datetime import datetime, timedelta

# --- 1. MOCK DATA STRUCTURES (Top par move kar diya gaya hai) ---

# Mock Users Table
MOCK_USERS = [
    {
        "id": 1,
        "email": "admin@solar.com",
        "password": "securepassword123",
        "name": "Admin User",
    },
    # Ismein aur users add kiye jaa sakte hain.
]

# Global counter for new user IDs (Ab MOCK_USERS ko access kar sakta hai)
LAST_USER_ID = MOCK_USERS[-1]["id"] if MOCK_USERS else 0

# Mock Devices Table - 100 devices
MOCK_DEVICES = []
ROOM_NAMES = ["Living Room", "Kitchen", "Bedroom", "Office", "Garage"]
DEVICE_TYPES = ["AC", "Heater", "Light", "Server"]


for i in range(1, 101):
    room = random.choice(ROOM_NAMES) + " " + str(random.randint(1, 4))
    device_type = random.choice(DEVICE_TYPES)

    # Device ki current state (power consumption)
    is_on_initial = random.random() < 0.8
    current_power = random.randint(100, 5000) if is_on_initial else 0
    status = "ON" if is_on_initial else "OFF"

    # Calculate Amperes based on Power (only if ON)
    voltage = random.randint(220, 240)
    amperes = (
        round(current_power / voltage + random.uniform(-0.1, 0.1), 2)
        if is_on_initial
        else 0.00
    )

    # NEW: Industrial Thresholds (Configuration)
    is_critical = random.choice([True, False])
    max_power_limit = (
        random.randint(3500, 6000) if is_critical else random.randint(1000, 4500)
    )
    max_ampere_limit = round(max_power_limit / 230, 2)  # 230V standard par calculate

    MOCK_DEVICES.append(
        {
            "id": i,
            "name": f"{device_type} Unit #{i}",
            "room": room,
            "status": status,
            "current_power_w": current_power,  # Power in Watts
            "voltage_v": voltage,  # Voltage in Volts
            "amperes_a": amperes,  # Amperes
            "total_kwh": round(
                random.uniform(10.5, 500.9), 2
            ),  # Total life-time energy usage
            "is_critical": is_critical,
            # CRITICAL FIX: Naming convention change kiya to match dashboard.js
            "max_power_w": max_power_limit,
            "max_amperes_a": max_ampere_limit,
        }
    )

LAST_DEVICE_ID = MOCK_DEVICES[-1]["id"] if MOCK_DEVICES else 0


def update_live_device_data():
    """MOCK function: ON devices ke live metrics (W, A, V, KWh) ko simulate karta hai."""
    for device in MOCK_DEVICES:
        if device["status"] == "ON":

            # Power Fluctuation: Current power mein -50W se +50W ka change
            current_p = device["current_power_w"]
            fluctuation = random.uniform(-50, 50)

            # Set minimum power to avoid setting status=ON but power=0
            new_power = max(10, current_p + fluctuation)

            # Voltage Fluctuation: Thoda sa change
            current_v = device["voltage_v"]
            new_voltage = current_v + random.uniform(-0.5, 0.5)

            # Amperes Re-calculate: I = P / V
            new_amperes = round(new_power / new_voltage, 2)

            # Total KWh Update: Small increment
            kwh_increment = round(new_power / 3600000 * 5, 6)  # Mock: Small increment

            device["current_power_w"] = round(new_power, 2)
            device["voltage_v"] = round(new_voltage, 1)
            device["amperes_a"] = round(new_amperes, 2)
            device["total_kwh"] = round(device["total_kwh"] + kwh_increment, 2)


# --- 2. UTILITY FUNCTIONS (Database Interaction ko represent karta hai) ---

def get_user_by_email(email):
    """Mock function: User ko email se dhoondhta hai."""
    return next((user for user in MOCK_USERS if user["email"] == email), None)


def get_all_devices():
    """Mock function: Sabhi devices ki list return karta hai."""
    return MOCK_DEVICES


def get_device_by_id(device_id):
    """Mock function: Specific device detail return karta hai."""
    device_id = int(device_id)
    return next((device for device in MOCK_DEVICES if device["id"] == device_id), None)


def get_device_by_name(name):
    """Mock function: Device ko name se dhoondhta hai."""
    return next(
        (device for device in MOCK_DEVICES if device["name"].lower() == name.lower()),
        None,
    )


def add_new_device(name, room, is_critical=False):
    """Mock function: Naya device add karta hai aur default values set karta hai."""
    global LAST_DEVICE_ID

    # Simple check for duplicate name
    if get_device_by_name(name):
        return None  # Device with this name already exists

    LAST_DEVICE_ID += 1

    # Default/Initial Load Configuration
    voltage = random.randint(220, 240)
    max_power_limit = (
        random.randint(3500, 6000) if is_critical else random.randint(1000, 4500)
    )
    max_ampere_limit = round(max_power_limit / voltage, 2)

    new_device = {
        "id": LAST_DEVICE_ID,
        "name": name,
        "room": room,
        "status": "OFF",
        "current_power_w": 0.00,
        "voltage_v": voltage,
        "amperes_a": 0.00,
        "total_kwh": 0.00,
        "is_critical": is_critical,
        "max_power_w": max_power_limit,
        "max_amperes_a": max_ampere_limit,
    }

    MOCK_DEVICES.append(new_device)
    return LAST_DEVICE_ID


def delete_device_by_id(device_id):
    """Mock function: Device ko ID se delete karta hai."""
    global MOCK_DEVICES
    device_id = int(device_id)

    initial_len = len(MOCK_DEVICES)
    # List comprehension se device ko remove karna
    MOCK_DEVICES = [device for device in MOCK_DEVICES if device["id"] != device_id]

    return len(MOCK_DEVICES) < initial_len, (
        "Device deleted successfully."
        if len(MOCK_DEVICES) < initial_len
        else "Device not found."
    )


def calculate_dashboard_metrics():
    """Dashboard ke liye Global KPIs calculate karta hai."""
    total_generation = round(
        random.uniform(50000, 150000), 2
    )  # Mock total generation (e.g., Solar Panel)
    total_load = sum(d["current_power_w"] for d in MOCK_DEVICES)

    # Savings (Mock calculation)
    savings = round(total_generation * 0.05, 2)  # 5 cents per Watt-hour ka saving

    return {
        "total_generation_kwh": round(total_generation / 1000, 2),  # kW-h mein
        "total_load_kw": round(total_load / 1000, 2),  # kW mein
        "savings_usd": savings,
        "num_devices_online": sum(1 for d in MOCK_DEVICES if d["status"] == "ON"),
        "num_total_devices": len(MOCK_DEVICES),
    }


# --- USER MANAGEMENT FUNCTIONS ---


def get_all_users():
    """Mock function: Sabhi users ki list (passwords chupa kar) return karta hai."""
    safe_users = []
    for user in MOCK_USERS:
        # Password ko '********' se replace kar rahe hain security ke liye
        safe_users.append(
            {
                "id": user["id"],
                "email": user["email"],
                "name": user["name"],
                "role": "Admin" if user["id"] == 1 else "Viewer",  # Simple role logic
                "last_login": (
                    datetime.now() - timedelta(hours=random.randint(1, 100))
                ).strftime("%Y-%m-%d %H:%M"),
            }
        )
    return safe_users


def add_new_user(email, name, password):
    """Mock function: Naya user add karta hai."""
    global LAST_USER_ID
    if get_user_by_email(email):
        return None  # User already exists

    LAST_USER_ID += 1
    new_user = {
        "id": LAST_USER_ID,
        "email": email,
        "password": password,  # Mock: Real mein hash hoga
        "name": name,
    }
    MOCK_USERS.append(new_user)
    return LAST_USER_ID


def delete_user_by_id(user_id):
    """Mock function: User ko ID se delete karta hai."""
    global MOCK_USERS
    user_id = int(user_id)

    # Admin user ko delete nahi kar sakte
    if user_id == 1:
        return False, "Cannot delete primary admin user."

    initial_len = len(MOCK_USERS)
    MOCK_USERS = [user for user in MOCK_USERS if user["id"] != user_id]

    return len(MOCK_USERS) < initial_len, (
        "User deleted successfully."
        if len(MOCK_USERS) < initial_len
        else "User not found."
    )


# --- HISTORICAL DATA FUNCTIONS ---


def generate_mock_historical_data(days=30):
    """30 dinon ka mock daily generation aur load data generate karta hai."""
    history = []

    # 30 din pehle se shuru karna
    start_date = datetime.now() - timedelta(days=days)

    for i in range(days):
        date = (start_date + timedelta(days=i)).strftime("%Y-%m-%d")

        # Generation: Thoda fluctuate karega (e.g., weather effect)
        daily_generation_kwh = round(
            random.uniform(50, 150) + (10 * random.normalvariate(0, 1)), 2
        )

        # Load: Thoda zyada stable
        daily_load_kwh = round(
            random.uniform(80, 120) + (5 * random.normalvariate(0, 1)), 2
        )

        history.append(
            {
                "date": date,
                "generation_kwh": max(
                    0, daily_generation_kwh
                ),  # Generation kabhi negative nahi ho sakta
                "load_kwh": daily_load_kwh,
            }
        )

    return history


MOCK_HISTORY_DATA = generate_mock_historical_data(90)  # Last 90 days ka data


def get_historical_energy_data():
    """Mock function: Historical data return karta hai."""
    return MOCK_HISTORY_DATA


def get_top_consumers(limit=5):
    """Mock function: Current power ke hisaab se top devices return karta hai."""
    # MOCK_DEVICES list se data sort karna

    # Ensure MOCK_DEVICES is sorted by 'current_power_w' in descending order
    sorted_devices = sorted(
        MOCK_DEVICES, key=lambda d: d["current_power_w"], reverse=True
    )

    # Top 'limit' devices ki simplified list return karna
    top_list = []
    for d in sorted_devices[:limit]:
        top_list.append(
            {
                "id": d["id"],
                "name": d["name"],
                "room": d["room"],
                "power_w": d["current_power_w"],
                "total_kwh": d["total_kwh"],
            }
        )

    return top_list


# NOTE: Jab asli PostgreSQL se connect karna hoga, toh yeh file ORM models aur
# connection setup ke liye use hogi. Abhi yeh sirf mock data serve kar rahi hai.
