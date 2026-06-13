# TableServe - Restaurant QR Menu & Ordering System

**TableServe** is a modern, full-stack web application designed to help restaurants streamline their ordering process. Customers can scan a QR code at their table to instantly view the menu, place orders, and interact with staff, all from their own device. The platform includes a comprehensive admin dashboard for restaurant owners to manage their menu, track orders in real-time, and view analytics.

---

## 🚀 Core Features

-   **Dynamic QR Code Menus**: Instant, contactless menu access for customers.
-   **Real-time Order Dashboard**: A live "kitchen view" for staff to see incoming orders as they are placed.
-   **Full Menu Management**: Admins can easily add, edit, disable, and categorize menu items, including variants (e.g., Small, Large) and add-ons (e.g., Extra Cheese).
-   **Live Customer Chat & Service Requests**: Customers can call a waiter, request the bill, or chat directly with staff through the app.
-   **Super Admin Panel**: A centralized dashboard for platform owners to manage all registered restaurants, their subscriptions, and system-wide settings.
-   **Secure & Scalable**: Built on Firebase with robust security rules and a modern serverless architecture.

---

## 🧱 Tech Stack

| Layer      | Technology Used                               |
| ---------- | --------------------------------------------- |
| Frontend   | **Next.js** with **React** (App Router)       |
| UI Library | **ShadCN UI** with **Tailwind CSS**           |
| AI         | **Genkit** (with Google's Gemini models)      |
| Backend    | **Firebase** (Authentication, Firestore, Storage)      |
| Hosting    | **Firebase Hosting** (with Cloud Functions for Next.js) |

---

## ⚙️ Getting Started – Local Setup

To run this project on your local machine, you need the Firebase CLI.

```bash
# Install Firebase CLI if you haven't already
npm install -g firebase-tools

# Log in to your Firebase account
firebase login
```

### **1. Install Dependencies**

Clone the repository and install the necessary npm packages.

```bash
npm install
```

### **2. Set Up Environment Variables**

Create a `.env.local` file in the root of your project. Copy the contents of `.env` into it and fill it with your Firebase project's **client-side** configuration keys.

You can find these keys in your Firebase project settings:
`Project Settings > General > Your apps > Web app > SDK setup and configuration`

Your `.env.local` file should look like this:
```
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=...
```

### **3. Run the Development Environment**

This project is configured to work seamlessly with the Firebase Emulator Suite, which simulates Firebase services locally.

```bash
# This single command starts the Next.js dev server and all Firebase emulators
firebase emulators:start
```

-   Your application will be available at **`http://localhost:9000`**.
-   The Firebase Emulator UI will be at **`http://localhost:4000`**.

---

## 🚀 Deployment

This application is configured for one-step deployment to Firebase Hosting.

1.  **Build the Project**:
    ```bash
    npm run build
    ```

2.  **Deploy to Firebase**:
    ```bash
    npm run deploy
    ```

Firebase will automatically build your Next.js application, package it into a Cloud Function, and deploy both the function and your static assets to Hosting.
