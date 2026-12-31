# My Money Tracker (Android APK Project)

Complete offline Android project converted from the HTML money tracker.

## Preserved Features (English)
- Total Available Balance card with quick Add Money edit button
- Total Added and Total Spent summary stats (formatted in `৳`)
- Add Money panel with Amount and Optional Note
- Expense Entry with Amount, Expense Category (Fuel, House Rent, Electricity Bill, Groceries, Mini Spends), Expense Note, and insufficient balance validation
- Transaction History page with All / Added / Expense filter tabs
- Asia/Dhaka (`en-GB`) timestamps on every entry
- Portable JSON Backup export (`My_Money_Tracker_Backup.json`) and Restore import
- Offline Mode with zero internet permission required

## Android Improvements
- Atomic internal file storage (`filesDir/money_tracker_data.json`) that survives WebView cache clears
- Native Android Storage Access Framework (SAF) file picker for reliable backup export and restore on Android 10–15
- Edge-to-edge status bar (`#173f35`), light navigation bar, and soft-keyboard inset handling
- Native Material confirmation and alert dialogs
- Android Back button closes Add Money or returns to Home before exiting
- Adaptive vector launcher icon

## Method 1: Build APK with Android Studio (Recommended)
1. Install Android Studio (Ladybug or newer) with Android SDK 35.
2. Open this folder via **File → Open**.
3. Wait for Gradle Sync to finish downloading dependencies.
4. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
5. Click **locate** in the notification banner to find:
   `app/build/outputs/apk/debug/app-debug.apk`

### Build a Signed Release APK
1. Click **Build → Generate Signed Bundle / APK...**
2. Select **APK** → **Next**.
3. Create a new keystore (save the `.jks` file and passwords safely).
4. Choose **release** build variant and click **Create**.
5. Output location: `app/release/app-release.apk`

## Method 2: Build APK from Command Line
Make sure JDK 17, Android SDK 35, and Gradle 8.9 are installed and `ANDROID_HOME` is set.

```bash
# Debug APK
gradle assembleDebug

# Output:
# app/build/outputs/apk/debug/app-debug.apk
```

## Method 3: Cloud Build via GitHub Actions (No Android Studio Needed)
1. Create a new GitHub repository and upload this project folder.
2. Open the **Actions** tab and run **Build Android APK**.
3. When the job completes, download `MyMoneyTracker-debug-apk` and extract `app-debug.apk`.

## Install on an Android Phone
1. Copy `app-debug.apk` (or signed `app-release.apk`) to your Android phone.
2. Open the file from your **Files** app.
3. If prompted, enable **Install unknown apps** for your file manager.
4. Tap **Install**, then **Open**.

## Compatibility
- Minimum Android version: Android 7.0 (API 24)
- Target Android version: Android 15 (API 35)
- Permissions required: None (100% offline)
