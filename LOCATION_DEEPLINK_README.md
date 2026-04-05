# Location Deep Linking Implementation

This feature allows the app to be opened when a user selects "open location in maps" in other applications like Instagram.

## How It Works

1. The app registers to handle location-based intents in Android via the AndroidManifest.xml
2. When a user clicks on a location link, the app appears in the selection dialog
3. When the user selects this app, it:
   - Parses the location data from the URI
   - Gets the user's current location
   - Calculates the distance between the user and the shared location
   - Uses Google Places API to search for a nearby restaurant (within 50 meters)
   - Navigates to the SpotDetailsScreen with the found place information and distance

## Implementation Details

### Android Manifest Changes
Added intent filters to handle:
- `geo:` URIs (standard location format)
- Maps URLs from maps.google.com

### LocationDeepLink.ts
Contains the logic for:
- Parsing multiple format variants of geo: URIs:
  - Standard format: `geo:latitude,longitude`
  - Address format: `geo:?q=address&center=lat,lng`
  - Maps query format: `geo:0,0?q=lat,lng`
- Getting user location and calculating distance using locationUtils.ts
- Integrating with Google Places API to find nearby places
- Storing location data for deferred navigation when needed
- Navigating to the SpotDetailsScreen with place information and distance

### Navigation Handling
The implementation includes a deferred navigation system:
- Stores location data when navigation isn't immediately available
- Attempts navigation once the navigation container is ready
- Ensures deep links work even when received before navigation is initialized

### API Integration
The implementation calls Google Places Nearby Search API to:
- Search for restaurants within 50 meters of the parsed coordinates
- Limit results to a single place (most relevant)
- Handle navigation based on the API response

### Distance Calculation
- Uses the locationUtils.ts module to get current user location
- Calculates the distance between user and the shared location
- Formats the distance in a user-friendly way (meters or kilometers)
- Provides this information to the SpotDetailsScreen

### App Integration
- Deep link handler initialized in App.tsx
- Navigation reference properly set up with onReady callback
- Cleanup on component unmount

## Configuration

Before using this feature in production:
1. Ensure the API key in `key.tsx` has Places API enabled

## Debugging

The implementation includes extensive logging to help debug issues:
- Detailed geo URI parsing logs
- Navigation reference status tracking
- API request and response logging
- Distance calculation information

## Testing

You can test this feature by:

1. Creating a geo URI link such as: `geo:?q=Restaurant&center=37.7749,-122.4194`
2. Opening it from another app or from ADB:
   ```
   adb shell am start -a android.intent.action.VIEW -d "geo:?q=Restaurant&center=37.7749,-122.4194"
   ```

## Error Handling

The implementation includes:
- Fallback navigation option when user location cannot be determined
- Deferred navigation when navigation reference isn't available
- Fallback to direct navigation with raw coordinates if no place is found
- Multiple parsing strategies for different URI formats
- Graceful error recovery

## Next Steps

To complete the implementation:
1. Uncomment and modify the navigation code in the `handleLocationDeepLink` function to navigate to your specific location screen
2. Add proper error handling and loading states
3. Consider adding iOS support if needed in the future 