# Techfest IIT Bombay Robotics Workshop Event Management System

Mobile-first full-stack event management platform for the **Techfest, IIT Bombay Robotics Workshop** at **Government Polytechnic Mumbai** (Date: 07/09/2026).

---

## 🔒 Firebase Security Rules Setup

To apply the production Role-Based Access Control (RBAC) security rules:

1. Open the [Firebase Console](https://console.firebase.google.com/).
2. Select your project: **`event-management-211a0`**.
3. In the left navigation sidebar, go to **Build** -> **Firestore Database**.
4. Click on the **Rules** tab.
5. Replace the existing rules with the contents of [`firestore.rules`](firebase/firestore.rules).
6. Click **Publish**.

---

## 👥 Authorized Team Roles Summary

| Team Member          | Role Level      | Authorized Email                     |
| -------------------- | --------------- | ------------------------------------ |
| Harshvardhan Hajgude | Main Admin      | `harshvardhanhajgude3244u@gmail.com` |
| Sai Rane             | Main Admin      | `sairane45@gmail.com`                |
| Anushka Bavge        | Main Admin      | `anushkabawge25@gmail.com`           |
| Admin                | Main Admin      | `shuklasoni842010@gmail.com`         |
| Vedika Gurav         | Manager         | `gurav.vedika22@gmail.com`           |
| Prajyot Mestry       | Monitor         | `prajyotvmestry05@gmail.com`         |
| Shravani Kadam       | Monitor         | `shravanikadam178@gmail.com`         |
| Dipesh Raut          | Attendance      | `lraut9670@gmail.com`                |
| Rishit Adhangale     | Grievance       | `drishadhangale8183@gmail.com`       |
| Omsai Bhalekar       | Grievance/Media | `omsaibhalekar2808@gmail.com`        |
| Jhanvi Karge          | Grievance       | `kargejanhvi@gmail.com`              |
| Mariam               | Grievance       | `mariamtoofani8109@gmail.com`        |
| Aalek Kanawade        | Grievance       | `aalekkanawade01@gmail.com`          |

---

## 🚀 Live Site & Deployment

- Live GitHub Pages URL: `https://harsh3244.github.io/Event-Management-/`

## Slot Allotment

- Students use [`pages/slot-allotment.html`](pages/slot-allotment.html) and enter the mail id used during registration to view their allotted slot.
- Main Admin, Semi-Admin, Dipesh (Attendance), Vedika (Manager), and Omsai (Grievance/Media) can save slots from the same page after signing in.
- Student roster entry now uses: `Name, Mail id, Enrollment No, Department`.
- Departments are limited to `AIML`, `CO`, and `IT`.
- Publish [`firebase/firestore.rules`](firebase/firestore.rules) after deploying this feature.
