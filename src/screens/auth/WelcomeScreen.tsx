// src/screens/WelcomeScreen.tsx
import React, {useState} from 'react';
import {View, Text, StyleSheet, Image, Dimensions, Alert} from 'react-native';
import CustomButton from '../../components/CustomButton';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/AppNavigator';
import Svg, {Circle, Path} from 'react-native-svg';
import LinearGradient from 'react-native-linear-gradient';
import PagerView from 'react-native-pager-view';
import Geolocation from '@react-native-community/geolocation';

type WelcomeScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'Welcome'
>;

interface WelcomeScreenProps {
  navigation: WelcomeScreenNavigationProp;
}

const {width, height} = Dimensions.get('window');

const Logo = () => (
  <View style={styles.logoContainer}>
    <Svg width="160" height="160" viewBox="0 0 28 28">
      <Circle cx="14" cy="14" r="11" fill="white" transform="translate(14 14) scale(1.2) translate(-14 -14)" />
      <Path
        d="M12 2a9 9 0 0 1 9 9c0 3.074-1.676 5.59-3.442 7.395a20.441 20.441 0 0 1-2.876 2.416l-.426.29-.2.133-.377.24-.336.205-.416.242a1.874 1.874 0 0 1-1.854 0l-.416-.242-.52-.32-.192-.125-.41-.273a20.638 20.638 0 0 1-3.093-2.566C4.676 16.589 3 14.074 3 11a9 9 0 0 1 9-9m0 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6"
        fill="#FF9700"
        transform="translate(2 2)"
      />
    </Svg>
  </View>
);

const WelcomeScreen: React.FC<WelcomeScreenProps> = ({navigation}) => {
  const [currentPage, setCurrentPage] = useState(0);
  const [locationPermissionGranted, setLocationPermissionGranted] = useState(false);
  const pagerRef = React.useRef<PagerView>(null);

  const requestLocationPermission = async () => {
    try {
      Geolocation.requestAuthorization(
        () => {
          // Success callback
          setLocationPermissionGranted(true);
        },
        (_) => {
          // Error callback
          Alert.alert(
            'Location Permission Required',
            'SpotSaver needs your location to show nearby spots. Please enable location services in your device settings.',
            [
              {
                text: 'Cancel',
                style: 'cancel',
              },
              {
                text: 'Open Settings',
                onPress: () => {
                  // You might want to add a deep link to settings here
                  Alert.alert('Please enable location services in your device settings');
                },
              },
            ],
          );
        },
      );
    } catch (error) {
      console.error('Error requesting location permission:', error);
    }
  };

  const handlePageChange = (position: number) => {
    // If trying to go to the last page (sign up/login) without location permission
    if (position === 5 && !locationPermissionGranted) {
      Alert.alert(
        'Location Permission Required',
        'Please grant location permission to continue.',
      );
      pagerRef.current?.setPage(4); // Go back to location permission page
      return;
    }
    setCurrentPage(position);
  };

  const pages = [
    {
      content: (
        <View style={styles.pageContent}>
        <Logo />
        <Text style={styles.title}>Welcome to SpotSaver</Text>
        <Text style={styles.subtitle}>
          Discover and save your favorite food spots
        </Text>
      </View>
      ),
    },
    {
      content: (
        <View style={styles.pageContent}>
          <Image 
            source={require('../../images/locatenearbyspots.png')} 
            style={styles.image}
            resizeMode="contain"
          />
          <Text style={styles.title}>Locate Nearby Spots</Text>
          <Text style={styles.subtitle}>
            Find the best food spots around you
          </Text>
        </View>
      ),
    },
    {
      content: (
        <View style={styles.pageContent}>
          <Image 
            source={require('../../images/viewspotdetails.png')} 
            style={styles.image}
            resizeMode="contain"
          />
          <Text style={styles.title}>View Spot Details</Text>
          <Text style={styles.subtitle}>
            Get all the information you need about each spot
          </Text>
        </View>
      ),
    },
    {
      content: (
        <View style={styles.pageContent}>
          <Image 
            source={require('../../images/saveandmanagecollections.png')} 
            style={styles.image}
            resizeMode="contain"
          />
          <Text style={styles.title}>Save and Manage Collections</Text>
          <Text style={styles.subtitle}>
            Keep track of your favorite spots and create collections
          </Text>
        </View>
      ),
    },
    {
      content: (
        <View style={styles.pageContent}>
          <Text style={styles.title}>Enable Location Services</Text>
          <Text style={styles.subtitle}>
            To show you the best spots near you, we need access to your location
          </Text>
          <View style={styles.buttonContainer}>
            <CustomButton
              title={locationPermissionGranted ? "Location Access Granted" : "Enable Location"}
              onPress={requestLocationPermission}
              style={[
                styles.signUpButton,
                locationPermissionGranted && {backgroundColor: '#4CAF50'}
              ]}
            />
          </View>
        </View>
      ),
    },
    {
      content: (
        <View style={styles.pageContent}>
          <Text style={styles.title}>Ready to Get Started?</Text>
          <Text style={styles.subtitle}>
            Join SpotSaver today and start discovering amazing food spots
          </Text>
      <View style={styles.buttonContainer}>
        <CustomButton
          title="Sign Up"
          onPress={() => navigation.navigate('SignUp')}
          style={styles.signUpButton}
        />
        <CustomButton
          title="Login"
          onPress={() => navigation.navigate('Login')}
          style={styles.loginButton}
          textStyle={styles.loginButtonText}
        />
          </View>
        </View>
      ),
    },
  ];

  return (
    <LinearGradient colors={['#FFC38C', '#FF9B7B']} style={styles.container}>
      <PagerView
        ref={pagerRef}
        style={styles.pagerView}
        initialPage={0}
        onPageSelected={(e) => handlePageChange(e.nativeEvent.position)}
      >
        {pages.map((page, index) => (
          <View key={index} style={styles.page}>
            {page.content}
          </View>
        ))}
      </PagerView>

      <View style={styles.pagination}>
        {pages.map((_, index) => (
          <View
            key={index}
            style={[
              styles.paginationDot,
              currentPage === index && styles.paginationDotActive,
            ]}
          />
        ))}
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'space-between',
  },
  pagerView: {
    flex: 1,
  },
  page: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pageContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  logoContainer: {
    marginBottom: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 10,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  subtitle: {
    fontSize: 18,
    color: '#fff',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
    marginBottom: 40,
  },
  image: {
    width: width * 0.8,
    height: height * 0.4,
    marginBottom: 20,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  paginationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    marginHorizontal: 5,
  },
  paginationDotActive: {
    backgroundColor: '#fff',
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  buttonContainer: {
    width: 350,
    gap: 15,
    paddingHorizontal: 20,
  },
  signUpButton: {
    backgroundColor: '#FF9700',
  },
  loginButton: {
    backgroundColor: 'white',
  },
  loginButtonText: {
    color: '#FF9700',
  },
});

export default WelcomeScreen;
