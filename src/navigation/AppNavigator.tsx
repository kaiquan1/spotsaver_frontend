// src/navigation/AppNavigator.tsx
import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import AppTabs from './AppTabs';
import SpotDetailsScreen from '../screens/SpotDetailsScreen';
import WelcomeScreen from '../screens/auth/WelcomeScreen';
import SignUpScreen from '../screens/auth/SignUpScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import CategorySearchScreen from '../screens/CategorySearchScreen';
import CollectionSpotScreen from '../screens/CollectionSpotScreen';
import AllCategoriesScreen from '../screens/AllCategoriesScreen';
import PopularTimesScreen from '../screens/PopularTimesScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';

export type RootStackParamList = {
  Welcome: undefined;
  SignUp: undefined;
  Login: undefined;
  AppTabs: {
    screen?: string;
    params?: { refresh?: boolean };
    firstName: string;
    isFirstLogin: boolean;
  };
  SpotDetailsScreen: {
    place: {
      place_id: string;
      name: string;
      distance: string;
    };
  };
  Search: {
    selectedCategory?: string;
  };
  CategorySearch: {
    category: string;
  };
  CollectionSpot: {
    collectionId: string;
    collectionName: string;
  };
  AllCategories: undefined;
  PopularTimes: {
    place_id: string;
  };
  EditProfile: undefined;
  ChangePassword: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const AppNavigator = () => {
  return (
    <Stack.Navigator initialRouteName="Welcome">
      <Stack.Screen
        name="Welcome"
        component={WelcomeScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="SignUp"
        component={SignUpScreen}
        options={{title: 'Sign Up'}}
      />
      <Stack.Screen
        name="Login"
        component={LoginScreen}
        options={{title: 'Login'}}
      />
      <Stack.Screen
        name="AppTabs"
        component={AppTabs}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="SpotDetailsScreen"
        component={SpotDetailsScreen}
        options={{title: 'Spot Details'}}
      />
      <Stack.Screen
        name="CategorySearch"
        component={CategorySearchScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="CollectionSpot"
        component={CollectionSpotScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AllCategories"
        component={AllCategoriesScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="PopularTimes"
        component={PopularTimesScreen}
        options={{title: 'Popular Times'}}
      />
      <Stack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{title: 'Edit Profile'}}
      />
      <Stack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{title: 'Change Password'}}
      />
    </Stack.Navigator>
  );
};

export default AppNavigator;
