# SpotSaver Frontend

SpotSaver is a React Native application for discovering and saving your favorite food spots.

## Project Architecture
This repository contains the mobile frontend code. To view the server-side logic, API documentation, and database schema, visit the backend repository:

**Backend Repository:** [https://github.com/kaiquan1/spotsaver_backend](https://github.com/kaiquan1/spotsaver_backend)

## Screenshots

<p align="center">
  <img src="./src/images/locatenearbyspots.png" width="30%" alt="Home Screen" />
  <img src="./src/images/viewspotdetails.png" width="30%" alt="Map Discovery" />
  <img src="./src/images/saveandmanagecollections.png" width="30%" alt="Place Details" />
</p>

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v16 or higher)
- **npm** or **Yarn**
- **Java Development Kit (JDK)** 11 or higher
- **Android Studio** with Android SDK
- **React Native CLI**: `npm install -g react-native-cli`

## Environment Setup

### 1. Android Studio Setup

1. Download and install [Android Studio](https://developer.android.com/studio)
2. Open Android Studio and install the following components via SDK Manager:
   - Android SDK Platform 33 (or higher)
   - Android SDK Build-Tools
   - Android Emulator
   - Android SDK Platform-Tools

3. Set up environment variables:
   ```bash
   # Add to your ~/.bashrc or ~/.zshrc
   export ANDROID_HOME=$HOME/Android/Sdk
   export PATH=$PATH:$ANDROID_HOME/emulator
   export PATH=$PATH:$ANDROID_HOME/platform-tools
   ```

### 2. Clone and Install Dependencies

```bash
# Clone the repository
git clone https://github.com/kaiquan1/spotsaver_frontend.git
cd spotsaver_frontend

# Install dependencies
npm install
# OR
yarn install
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory:

```env
API_KEY=your_google_places_api_key
MAPBOX_ACCESS_TOKEN=your_mapbox_token
OUTSCRAPER_API_KEY=your_outscraper_key
```

### 4. Setup Android Configuration

1. Navigate to the `android` directory and create/update configuration files:

```bash
cd android
```

2. Create `local.properties` file if it doesn't exist:
```properties
sdk.dir=/path/to/your/Android/Sdk
```

3. Update `secrets.properties` with your API keys (if needed)

## Building the Application

### Development Build

#### Option 1: Using React Native CLI

```bash
# Start Metro bundler in one terminal
npm start
# OR
yarn start

# In a new terminal, run the Android build
npm run android
# OR
yarn android
```

#### Option 2: Using Android Studio

1. Open the `android` folder in Android Studio
2. Let Gradle sync complete
3. Click the "Run" button or press `Shift + F10`

### Production Build

#### Generate Release APK

1. Navigate to the android directory:
```bash
cd android
```

2. Build the release APK:
```bash
./gradlew assembleRelease
```

3. The APK will be located at:
```
android/app/build/outputs/apk/release/app-release.apk
```

#### Generate Release Bundle (AAB)

For Google Play Store submission:

```bash
cd android
./gradlew bundleRelease
```

The bundle will be located at:
```
android/app/build/outputs/bundle/release/app-release.aab
```

## Running the App

### On Android Emulator

1. Create an AVD (Android Virtual Device) in Android Studio
2. Start the emulator
3. Run: `npm run android` or `yarn android`

### On Physical Device

1. Enable Developer Options on your Android device
2. Enable USB Debugging
3. Connect your device via USB
4. Run: `npm run android` or `yarn android`

Verify device connection:
```bash
adb devices
```

## Key Technologies

- **React Native** - Mobile framework
- **React Navigation** - Navigation library
- **@rnmapbox/maps** - Map integration
- **React Native Vector Icons** - Icon library
- **Axios** - HTTP client
- **TypeScript** - Type safety