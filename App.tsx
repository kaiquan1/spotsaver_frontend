// src/App.tsx
import React, {useEffect, useRef, useState} from 'react';
import {
  NavigationContainer,
  NavigationContainerRef,
} from '@react-navigation/native';
import {UserProvider} from './src/context/UserContext';
import {AuthProvider} from './src/context/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';
import {
  initializeDeepLinks,
  setNavigationRef,
} from './src/utils/LocationDeepLink';
import {User} from './src/types';
import {RootStackParamList} from './src/navigation/AppNavigator';
import {View, ActivityIndicator, StyleSheet} from 'react-native';

interface UserContextRenderProps {
  setUser: (user: User | null) => void;
}

// const LoadingScreen = () => (
//   <View style={styles.loadingContainer}>
//     <ActivityIndicator size="large" color="#FF6B00" />
//   </View>
// );

const App = () => {
  const navigationRef =
    useRef<NavigationContainerRef<RootStackParamList>>(null);
  const [isLoadingDeepLink, setIsLoadingDeepLink] = useState(false);

  // Handle navigation ready state
  const handleNavigationReady = () => {
    console.log('Navigation is ready, setting navigation ref');
    if (navigationRef.current) {
      setNavigationRef(navigationRef.current);
    }
  };

  useEffect(() => {
    console.log('App mounted, initializing deep links');
    // Initialize deep link handling and get cleanup function
    const cleanupDeepLinks = initializeDeepLinks(setIsLoadingDeepLink);

    // Also set navigation ref if it's already available
    if (navigationRef.current) {
      console.log('Navigation ref available on mount');
      setNavigationRef(navigationRef.current);
    }

    return () => {
      // Clear navigation reference on unmount
      console.log('App unmounting, cleaning up');
      setNavigationRef(null);

      // Call the cleanup function if it exists
      if (cleanupDeepLinks) {
        cleanupDeepLinks();
      }
    };
  }, []);

  // if (isLoadingDeepLink) {
  //   return <LoadingScreen />;
  // }

  return (
    <NavigationContainer ref={navigationRef} onReady={handleNavigationReady}>
      <UserProvider>
        {({setUser}: UserContextRenderProps) => (
          <AuthProvider setUser={setUser}>
            <AppNavigator />
          </AuthProvider>
        )}
      </UserProvider>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
});

export default App;
