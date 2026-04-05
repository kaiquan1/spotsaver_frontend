// src/navigation/AppTabs.tsx
import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {Pressable, PressableProps, View} from 'react-native';
import HomeScreen from '../screens/HomeScreen';
import MapScreen from '../screens/MapScreen';
import SearchScreen from '../screens/SearchScreen';
import CollectionsScreen from '../screens/CollectionsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import TestScreen from '../screens/TestScreen';
import Icon from 'react-native-vector-icons/Ionicons';
import {RouteProp} from '@react-navigation/native';
import {RootStackParamList} from './AppNavigator';

// Define Param List for the Tab Navigator
type TabParamList = {
  Home: { firstName: string, isFirstLogin: boolean };
  Map: undefined;
  Search: undefined;
  Collections: undefined;
  Profile: undefined;
  Test: undefined;
};

type AppTabsRouteProp = RouteProp<RootStackParamList, 'AppTabs'>;

interface AppTabsProps {
  route: AppTabsRouteProp;
}

const Tab = createBottomTabNavigator<TabParamList>();

const getTabBarIcon = (routeName: keyof TabParamList, color: string, size: number) => {
  let iconName = '';

  switch (routeName) {
    case 'Home':
      iconName = 'home-outline';
      break;
    case 'Map':
      iconName = 'map-outline';
      break;
    case 'Search':
      iconName = 'search-outline';
      break;
    case 'Collections':
      iconName = 'bookmark-outline';
      break;
    case 'Profile':
      iconName = 'person-outline';
      break;
    case 'Test':
      iconName = 'bug-outline';
      break;
    default:
      iconName = 'help-circle-outline';
  }

  return <Icon name={iconName} size={size} color={color} />;
};

const CustomTabBarButton = (
  props: React.JSX.IntrinsicAttributes &
    PressableProps &
    React.RefAttributes<View>,
) => (
  <Pressable
    {...props}
    android_ripple={{color: 'rgba(255, 179, 0, 0.2)', borderless: true}}
  />
);

const AppTabs: React.FC<AppTabsProps> = ({route}) => {
  const {firstName, isFirstLogin} = route.params;

  return (
    <Tab.Navigator
      screenOptions={({route}) => ({
        tabBarIcon: ({color, size}) => getTabBarIcon(route.name, color, size),
        tabBarActiveTintColor: '#ffb300',
        tabBarInactiveTintColor: '#000',
        tabBarButton: CustomTabBarButton,
        tabBarStyle: {
          height: 60,
          paddingBottom: 5,
          paddingTop: 5,
        },
        // tabBarItemStyle: {
        //   padding: 4,
        // },
        // tabBarLabelStyle: {
        //   fontSize: 12,
        //   marginTop: 0,
        // },
      })}>
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        initialParams={{firstName, isFirstLogin}}
        options={{headerShown: false}}
      />
      <Tab.Screen
        name="Map"
        component={MapScreen}
        options={{headerShown: false}}
      />
      <Tab.Screen
        name="Search"
        component={SearchScreen}
        options={{headerShown: false}}
      />
      <Tab.Screen
        name="Collections"
        component={CollectionsScreen}
        options={{headerShown: false}}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{headerShown: false}}
      />
      {/* <Tab.Screen
        name="Test"
        component={TestScreen}
        options={{headerShown: false}}
      /> */}
    </Tab.Navigator>
  );
};

export default AppTabs;
