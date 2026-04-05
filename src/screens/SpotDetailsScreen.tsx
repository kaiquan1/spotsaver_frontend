import React, {useEffect, useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Dimensions,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  ToastAndroid,
  Platform,
  LayoutChangeEvent,
  Linking,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {createMaterialTopTabNavigator} from '@react-navigation/material-top-tabs';
import {API_KEY} from '../../key';
import apiService from '../services/api';
import {useUser} from '../context/UserContext';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../navigation/AppNavigator';
import {showLocation} from 'react-native-map-link';
import {launchImageLibrary} from 'react-native-image-picker';
import {getCurrentLocation} from '../utils/locationUtils';
import ImageView from 'react-native-image-viewing';
import {processCategories} from '../utils/categoryUtils';

const Tab = createMaterialTopTabNavigator();

interface SpotDetails {
  id: string;
  displayName: {text: string};
  types: string[];
  location: {latitude: number; longitude: number};
  priceRange?: string;
  shortFormattedAddress: string;
  regularOpeningHours?: any;
  nationalPhoneNumber: string;
  rating: number;
  photos?: {name: string}[];
  reviews?: Review[];
}

interface Period {
  open: {
    day: number;
    hour: number;
    minute: number;
  };
  close?: {
    day: number;
    hour: number;
    minute: number;
  };
}

interface OpeningHours {
  periods: Period[];
  weekdayDescriptions: string[];
  openNow?: boolean;
}

interface Collection {
  name: string;
  collection_id: string;
  created_at: string;
  updated_at: string;
}

interface CollectionWithSpots extends Collection {
  hasSpot: boolean;
}

interface Review {
  name: string;
  relativePublishTimeDescription: string;
  rating: number;
  text: {
    text: string;
    languageCode: string;
  };
  originalText?: {
    text: string;
    languageCode: string;
  };
  authorAttribution: {
    displayName: string;
    uri: string;
    photoUri: string;
  };
  publishTime: string;
  likes: number;
  images?: {
    image_id: string;
    image_url: string;
    signed_url: string;
  }[];
}

interface SpotDetailsScreenProps {
  route?: {
    params: {
      place: {
        place_id: string;
        name: string;
        distance: string;
      };
    };
  };
}

const OpeningHoursBox = ({
  regularOpeningHours,
}: {
  regularOpeningHours: OpeningHours;
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const today = new Date().getDay();
  const now = new Date();
  const currentTime = now.getHours() * 60 + now.getMinutes();

  const is24HourPeriod = (period: Period) => {
    return !period.close;
  };

  const isCurrentlyOpen = () => {
    // If the API provides openNow, use it
    if (regularOpeningHours.openNow !== undefined) {
      return regularOpeningHours.openNow;
    }

    // Get all periods that include today
    const periodsForToday = regularOpeningHours.periods.filter(
      p => p.open.day === today,
    );

    // Check if any period indicates 24-hour operation
    if (periodsForToday.some(is24HourPeriod)) {
      return true;
    }

    // Check if we're in any of today's regular periods
    return periodsForToday.some(p => {
      if (!p.close) return true; // 24-hour period

      const openTime = p.open.hour * 60 + p.open.minute;
      const closeTime = p.close.hour * 60 + p.close.minute;

      if (p.open.day === p.close.day) {
        // Same day period
        return currentTime >= openTime && currentTime < closeTime;
      } else {
        // Overnight period
        return currentTime >= openTime || currentTime < closeTime;
      }
    });
  };

  const getNextOpeningTime = () => {
    // If currently in a 24-hour period, there is no "next" opening time
    const periodsForToday = regularOpeningHours.periods.filter(
      p => p.open.day === today,
    );
    if (periodsForToday.some(is24HourPeriod)) {
      return null;
    }

    // Find the next opening time today
    const nextPeriodToday = periodsForToday.find(p => {
      const openTime = p.open.hour * 60 + p.open.minute;
      return openTime > currentTime;
    });

    if (nextPeriodToday) {
      return {
        hour: nextPeriodToday.open.hour,
        minute: nextPeriodToday.open.minute,
        isNextDay: false,
      };
    }

    // Look for the next day with an opening time
    for (let i = 1; i <= 7; i++) {
      const nextDay = (today + i) % 7;
      const periodsForNextDay = regularOpeningHours.periods.filter(
        p => p.open.day === nextDay,
      );

      if (periodsForNextDay.length > 0) {
        // If it's a 24-hour period, the place opens at midnight
        if (periodsForNextDay.some(is24HourPeriod)) {
          return {
            hour: 0,
            minute: 0,
            isNextDay: true,
          };
        }

        // Get the earliest opening time for that day
        const sortedPeriods = [...periodsForNextDay].sort((a, b) => {
          const aTime = a.open.hour * 60 + a.open.minute;
          const bTime = b.open.hour * 60 + b.open.minute;
          return aTime - bTime;
        });

        return {
          hour: sortedPeriods[0].open.hour,
          minute: sortedPeriods[0].open.minute,
          isNextDay: true,
        };
      }
    }

    return null;
  };

  const getNextClosingTime = () => {
    // For 24-hour operations, there is no closing time
    const periodsForToday = regularOpeningHours.periods.filter(
      p => p.open.day === today,
    );
    if (periodsForToday.some(is24HourPeriod)) {
      return null;
    }

    // Find the current period
    const currentPeriod = periodsForToday.find(p => {
      if (!p.close) return true; // 24-hour period

      const openTime = p.open.hour * 60 + p.open.minute;
      const closeTime = p.close.hour * 60 + p.close.minute;

      if (p.open.day === p.close.day) {
        return currentTime >= openTime && currentTime < closeTime;
      } else {
        return currentTime >= openTime || currentTime < closeTime;
      }
    });

    if (currentPeriod && currentPeriod.close) {
      return {
        hour: currentPeriod.close.hour,
        minute: currentPeriod.close.minute,
        isNextDay: currentPeriod.open.day !== currentPeriod.close.day,
      };
    }

    return null;
  };

  const getCurrentDayHours = () => {
    const isOpen = isCurrentlyOpen();

    if (isOpen) {
      const nextClose = getNextClosingTime();
      if (nextClose) {
        const closeTime = formatTime(nextClose.hour, nextClose.minute);
        return (
          <View style={styles.currentDayHours}>
            <Text style={[styles.openNowText, {color: '#4CAF50'}]}>Open</Text>
            <Text style={styles.infoTextWithIcon}> · Closes {closeTime}</Text>
          </View>
        );
      }
      // If no closing time, it's open 24 hours
      return (
        <View style={styles.currentDayHours}>
          <Text style={[styles.openNowText, {color: '#4CAF50'}]}>Open</Text>
          <Text style={styles.infoTextWithIcon}> · Open 24 hours</Text>
        </View>
      );
    } else {
      const nextOpen = getNextOpeningTime();
      if (nextOpen) {
        const openTime = formatTime(nextOpen.hour, nextOpen.minute);
        return (
          <View style={styles.currentDayHours}>
            <Text style={[styles.openNowText, {color: '#DC3545'}]}>Closed</Text>
            <Text style={styles.infoTextWithIcon}>
              {nextOpen.isNextDay ? ' · Opens tomorrow at ' : ' · Opens '}
              {openTime}
            </Text>
          </View>
        );
      }
      return (
        <View style={styles.currentDayHours}>
          <Text style={[styles.openNowText, {color: '#DC3545'}]}>Closed</Text>
        </View>
      );
    }
  };

  const renderWeeklyHours = () => {
    // Convert JS day (0=Sunday) to weekdayDescriptions index (0=Monday)
    // Mapping: Sun(0)->6, Mon(1)->0, Tue(2)->1, Wed(3)->2, Thu(4)->3, Fri(5)->4, Sat(6)->5
    const todayIndex = today === 0 ? 6 : today - 1;
    console.log(
      'Today JS day:',
      today,
      'weekdayDescriptions index:',
      todayIndex,
    );

    return regularOpeningHours.weekdayDescriptions.map(
      (desc: string, index: number) => (
        <Text
          key={index}
          style={[
            styles.weeklyHourText,
            index === todayIndex && styles.currentDayText,
          ]}>
          {desc}
        </Text>
      ),
    );
  };

  const formatTime = (hour: number, minute: number) => {
    console.log('Formatting time - input hour:', hour, 'minute:', minute);
    // Format directly without using Date object to avoid timezone issues
    const hour12 = hour % 12 || 12;
    const ampm = hour < 12 ? 'AM' : 'PM';
    // Zero pad minutes if needed
    const minuteStr = minute < 10 ? `0${minute}` : `${minute}`;
    const formattedTime = `${hour12}:${minuteStr} ${ampm}`;
    console.log('Formatted result:', formattedTime);
    return formattedTime;
  };

  return (
    <TouchableOpacity
      style={styles.infoBox}
      onPress={() => setIsExpanded(!isExpanded)}>
      <View style={styles.infoBoxContent}>
        <Ionicons name="time-outline" size={24} color="#666" />
        <View style={styles.hoursContainer}>
          {isExpanded ? renderWeeklyHours() : getCurrentDayHours()}
        </View>
        <Ionicons
          name={isExpanded ? 'chevron-up-outline' : 'chevron-down-outline'}
          size={24}
          color="#666"
        />
      </View>
    </TouchableOpacity>
  );
};

const OverviewTab = ({spot}: {spot: SpotDetails}) => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const handlePopularTimesPress = () => {
    navigation.navigate('PopularTimes', {
      place_id: spot.id,
    });
  };

  const handlePhonePress = async (phoneNumber: string) => {
    try {
      // Remove any non-numeric characters from the phone number
      const cleanNumber = phoneNumber.replace(/\D/g, '');
      // Add the tel: prefix for the phone dialer
      const url = `tel:${cleanNumber}`;

      // Check if the device can handle the URL
      const canOpen = await Linking.canOpenURL(url);

      if (canOpen) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Error', 'Cannot open phone dialer');
      }
    } catch (error) {
      console.error('Error opening phone dialer:', error);
      Alert.alert('Error', 'Failed to open phone dialer');
    }
  };

  return (
    <View style={styles.tabContainer}>
      <View style={styles.infoBox}>
        <View style={styles.infoBoxContent}>
          <Ionicons name="location-outline" size={24} color="#666" />
          <Text style={styles.infoTextWithIcon}>
            {spot.shortFormattedAddress}
          </Text>
        </View>
      </View>
      {spot.regularOpeningHours ? (
        <OpeningHoursBox regularOpeningHours={spot.regularOpeningHours} />
      ) : (
        <View style={styles.infoBox}>
          <View style={styles.infoBoxContent}>
            <Ionicons name="time-outline" size={24} color="#666" />
            <Text style={styles.infoTextWithIcon}>Hours not available</Text>
          </View>
        </View>
      )}
      {spot.nationalPhoneNumber && (
        <TouchableOpacity
          style={styles.infoBox}
          onPress={() => handlePhonePress(spot.nationalPhoneNumber)}>
          <View style={styles.infoBoxContent}>
            <Ionicons name="call-outline" size={24} color="#666" />
            <Text style={[styles.infoTextWithIcon, styles.phoneNumberText]}>
              {spot.nationalPhoneNumber}
            </Text>
            <Ionicons name="chevron-forward-outline" size={24} color="#666" />
          </View>
        </TouchableOpacity>
      )}
      <TouchableOpacity
        style={styles.infoBox}
        onPress={handlePopularTimesPress}>
        <View style={styles.infoBoxContent}>
          <Ionicons name="people-outline" size={24} color="#666" />
          <Text style={styles.infoTextWithIcon}>View Popular Times</Text>
          <Ionicons name="chevron-forward-outline" size={24} color="#666" />
        </View>
      </TouchableOpacity>
    </View>
  );
};

const MenuTab = ({spot}: {spot: SpotDetails | null}) => {
  const [menuImages, setMenuImages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [imageDimensions, setImageDimensions] = useState<
    Record<string, {width: number; height: number; error?: boolean}>
  >({});
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [isImageViewerVisible, setIsImageViewerVisible] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  const handleImagePress = (index: number) => {
    setSelectedImageIndex(index);
    setIsImageViewerVisible(true);
  };

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const {width} = event.nativeEvent.layout;
    setContainerWidth(width - 32);
  }, []);

  const fetchMenuImages = useCallback(async () => {
    if (!spot) return;
    setImageDimensions({});

    try {
      const response = await apiService.getSpotMenuImages(spot.id);
      const approvedImages = response.data.filter(
        (image: any) => image.approved,
      );
      setMenuImages(approvedImages);
      setError(null);
    } catch (err) {
      console.error('Error fetching menu images:', err);
      setError('Failed to load menu images');
    } finally {
      setLoading(false);
    }
  }, [spot]);

  useEffect(() => {
    fetchMenuImages();
  }, [fetchMenuImages]);

  useEffect(() => {
    if (menuImages.length > 0 && containerWidth > 0) {
      menuImages.forEach(image => {
        if (!imageDimensions[image.signed_url]) {
          Image.getSize(
            image.signed_url,
            (width, height) => {
              setImageDimensions(prev => ({
                ...prev,
                [image.signed_url]: {width, height},
              }));
            },
            fetchError => {
              console.error(
                `Failed to get size for ${image.signed_url}:`,
                fetchError,
              );
              setImageDimensions(prev => ({
                ...prev,
                [image.signed_url]: {width: 0, height: 0, error: true},
              }));
            },
          );
        }
      });
    }
  }, [menuImages, containerWidth, imageDimensions]); // Add imageDimensions dependency

  const handleContributePress = async () => {
    if (!spot) return;

    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 5,
        quality: 0.8,
      });

      if (result.didCancel) {
        return;
      }

      if (!result.assets || result.assets.length === 0) {
        return;
      }

      setUploading(true);

      // Process each image
      for (const asset of result.assets) {
        try {
          // Get the file extension from the URI or use default
          const fileExtension =
            asset.uri?.split('.').pop()?.toLowerCase() || 'jpg';
          const contentType = `image/${fileExtension}`;

          // Generate a unique filename using spot name and random string
          const randomString = Math.random().toString(36).substring(2, 15);
          const filename = `${spot.displayName.text
            .replace(/[^a-z0-9]/gi, '_')
            .toLowerCase()}_${randomString}.${fileExtension}`;

          console.log(
            'Getting signed URL for filename:',
            filename,
            'with content type:',
            contentType,
          );
          // Get signed URL
          const signedUrlResponse = await apiService.getSignedUrl(
            filename,
            contentType,
          );
          console.log('Signed URL response:', signedUrlResponse.data);
          const {signed_url, public_url} = signedUrlResponse.data;

          // Upload to GCS
          console.log('Uploading to GCS with signed URL:', signed_url);
          try {
            // Create blob from image
            console.log('Creating blob from image URI:', asset.uri);
            const response = await fetch(asset.uri!);
            const blob = await response.blob();
            console.log('Blob created:', {
              size: blob.size,
              type: blob.type,
            });

            // Upload to GCS using fetch
            const uploadResponse = await fetch(signed_url, {
              method: 'PUT',
              body: blob,
              headers: {
                'Content-Type': contentType,
              },
            });

            if (!uploadResponse.ok) {
              throw new Error(
                `Upload failed with status ${uploadResponse.status}`,
              );
            }

            console.log('GCS upload response:', uploadResponse);
          } catch (uploadError: any) {
            console.error('GCS upload error:', {
              error: uploadError,
              message: uploadError.message,
            });
            throw uploadError;
          }

          // Register the image with the backend
          console.log('Registering image with backend:', public_url);
          await apiService.registerMenuImage(spot.id, public_url);
          console.log('Image registered successfully');
        } catch (error: any) {
          console.error('Error processing image:', {
            error,
            message: error.message,
            response: error.response?.data,
            status: error.response?.status,
          });
          Alert.alert(
            'Error',
            `Failed to upload image: ${error.message || 'Unknown error'}`,
          );
          return;
        }
      }

      ToastAndroid.show(
        'Images uploaded successfully! They will be reviewed by our team.',
        ToastAndroid.LONG,
      );
      // Refresh the menu images
      await fetchMenuImages();
    } catch (error: any) {
      console.error('Error in handleContributePress:', {
        error,
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });
      Alert.alert('Error', 'Failed to upload images. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.tabContainer}>
        <ActivityIndicator size="large" color="#FF6B00" style={styles.loader} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.tabContainer}>
        <Text style={styles.emptyTabText}>{error}</Text>
      </View>
    );
  }

  return (
    <View style={styles.tabContainer}>
      <TouchableOpacity
        style={styles.contributeButton}
        onPress={handleContributePress}
        disabled={uploading || loading}>
        <Ionicons name="cloud-upload-outline" size={20} color="#FFF" />
        <Text style={styles.contributeButtonText}>
          {uploading ? 'Uploading...' : 'Contribute Images'}
        </Text>
      </TouchableOpacity>

      {menuImages.length === 0 && !loading ? (
        <View style={styles.emptyMenuContainer}>
          <Ionicons name="restaurant-outline" size={48} color="#666" />
          <Text style={styles.emptyMenuText}>No menu data available</Text>
          <Text style={styles.emptyMenuSubtext}>
            Would you like to contribute?
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.menuScrollView}
          contentContainerStyle={styles.menuScrollViewContent}
          nestedScrollEnabled={true}
          scrollEventThrottle={16}
          onLayout={onLayout}
          onScroll={event => {
            event.stopPropagation();
          }}>
          {menuImages.map((image, index) => {
            const dims = imageDimensions[image.signed_url];
            const isLoadingDims = !dims;
            const hasError = dims?.error;
            let imageHeight = 200;

            if (dims && !dims.error && containerWidth > 0 && dims.width > 0) {
              const aspectRatio = dims.height / dims.width;
              imageHeight = containerWidth * aspectRatio;
            }

            return (
              <View
                key={image.menu_id}
                style={[styles.menuImageContainer, {minHeight: imageHeight}]}>
                {isLoadingDims && !hasError && (
                  <ActivityIndicator
                    style={styles.imageLoader}
                    size="large"
                    color="#FF6B00"
                  />
                )}
                {hasError && (
                  <View style={styles.imageErrorContainer}>
                    <Ionicons
                      name="alert-circle-outline"
                      size={40}
                      color="#DC3545"
                    />
                    <Text style={styles.imageErrorText}>Cannot load image</Text>
                  </View>
                )}
                {!isLoadingDims && !hasError && containerWidth > 0 && (
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => handleImagePress(index)}>
                    <Image
                      source={{uri: image.signed_url}}
                      style={[
                        styles.menuImage,
                        {height: imageHeight, width: containerWidth},
                      ]}
                      resizeMode="contain"
                    />
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
          <ImageView
            images={menuImages.map(img => ({uri: img.signed_url}))}
            imageIndex={selectedImageIndex}
            visible={isImageViewerVisible}
            onRequestClose={() => setIsImageViewerVisible(false)}
            swipeToCloseEnabled={true}
            doubleTapToZoomEnabled={true}
          />
        </ScrollView>
      )}
    </View>
  );
};

// Placeholder for Google Reviews Tab
const GoogleReviewsTab = ({spot}: {spot: SpotDetails | null}) => {
  if (!spot || !spot.reviews || spot.reviews.length === 0) {
    return (
      <View style={styles.nestedTabContainer}>
        <Text style={styles.emptyTabText}>No Google reviews available.</Text>
      </View>
    );
  }

  const renderStars = (rating: number) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      if (i <= Math.floor(rating)) {
        // Full star
        stars.push(<Ionicons key={i} name="star" size={16} color="#FFD700" />);
      } else if (i === Math.ceil(rating) && rating % 1 !== 0) {
        // Half star
        stars.push(
          <Ionicons key={i} name="star-half" size={16} color="#FFD700" />,
        );
      } else {
        // Empty star
        stars.push(
          <Ionicons key={i} name="star-outline" size={16} color="#FFD700" />,
        );
      }
    }
    return <View style={styles.starsContainer}>{stars}</View>;
  };

  return (
    <ScrollView style={styles.nestedTabContainer}>
      <View style={styles.overallRatingContainer}>
        <Text style={styles.overallRatingText}>{spot.rating.toFixed(1)}</Text>
        {renderStars(spot.rating)}
      </View>
      {spot.reviews.map((review, index) => (
        <View key={review.name || index} style={styles.reviewItem}>
          <View style={styles.reviewHeader}>
            <Image
              source={{uri: review.authorAttribution.photoUri}}
              style={styles.authorImage}
            />
            <View style={styles.reviewHeaderText}>
              <Text style={styles.authorName}>
                {review.authorAttribution.displayName}
              </Text>
              <Text style={styles.publishTime}>
                {review.relativePublishTimeDescription}
              </Text>
            </View>
          </View>
          {renderStars(review.rating)}
          {review.text?.text && (
            <Text style={styles.reviewText}>{review.text.text}</Text>
          )}
        </View>
      ))}
    </ScrollView>
  );
};

// Placeholder for SpotSaver Reviews Tab
const SpotSaverReviewsTab = ({spot}: {spot: SpotDetails | null}) => {
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showWriteReviewModal, setShowWriteReviewModal] = useState(false);
  const [showEditReviewModal, setShowEditReviewModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedReview, setSelectedReview] = useState<any | null>(null);
  const {user} = useUser();

  useEffect(() => {
    const fetchReviews = async () => {
      if (!spot) return;

      try {
        const response = await apiService.getSpotReviews(spot.id);
        setReviews(response.data);
        setError(null);
      } catch (err) {
        console.error('Error fetching reviews:', err);
        setError('Failed to load reviews');
      } finally {
        setLoading(false);
      }
    };

    fetchReviews();
  }, [spot]);

  const renderStars = (rating: number) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      if (i <= Math.floor(rating)) {
        // Full star
        stars.push(<Ionicons key={i} name="star" size={16} color="#FFD700" />);
      } else if (i === Math.ceil(rating) && rating % 1 !== 0) {
        // Half star
        stars.push(
          <Ionicons key={i} name="star-half" size={16} color="#FFD700" />,
        );
      } else {
        // Empty star
        stars.push(
          <Ionicons key={i} name="star-outline" size={16} color="#FFD700" />,
        );
      }
    }
    return <View style={styles.starsContainer}>{stars}</View>;
  };

  const calculateAverageRating = () => {
    if (reviews.length === 0) return 0;
    const sum = reviews.reduce((acc, review) => acc + review.rating, 0);
    return sum / reviews.length;
  };

  const handleWriteReview = () => {
    if (!user) {
      Alert.alert('Error', 'Please log in to write a review');
      return;
    }
    setShowWriteReviewModal(true);
  };

  const hasUserReviewed = () => {
    if (!user) return false;
    return reviews.some(review => review.user_id === user.id);
  };

  const handleEditReview = (review: any) => {
    setSelectedReview(review);
    setShowEditReviewModal(true);
  };

  const handleDeleteReview = (review: any) => {
    setSelectedReview(review);
    setShowDeleteModal(true);
  };

  const confirmDeleteReview = async () => {
    if (!selectedReview || !spot) return;

    try {
      await apiService.deleteReview(selectedReview.review_id);
      // Refresh reviews
      const response = await apiService.getSpotReviews(spot.id);
      setReviews(response.data);
      showToast('Review deleted successfully');
    } catch (error) {
      console.error('Error deleting review:', error);
      Alert.alert('Error', 'Failed to delete review');
    } finally {
      setShowDeleteModal(false);
      setSelectedReview(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.nestedTabContainer}>
        <ActivityIndicator size="large" color="#FF6B00" style={styles.loader} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.nestedTabContainer}>
        <Text style={styles.emptyTabText}>{error}</Text>
      </View>
    );
  }

  const averageRating = reviews.length === 0 ? 0 : calculateAverageRating();

  return (
    <ScrollView style={styles.nestedTabContainer}>
      <View style={styles.overallRatingContainer}>
        <Text style={styles.overallRatingText}>{averageRating.toFixed(1)}</Text>
        <View style={styles.ratingAndCountContainer}>
          {renderStars(averageRating)}
          <Text style={styles.reviewCountText}>({reviews.length})</Text>
        </View>
      </View>
      {!hasUserReviewed() && (
        <TouchableOpacity
          style={styles.writeReviewButton}
          onPress={handleWriteReview}>
          <Text style={styles.writeReviewButtonText}>Write a Review</Text>
        </TouchableOpacity>
      )}
      {reviews.length === 0 ? (
        <View style={styles.emptyReviewsContainer}>
          <Ionicons name="chatbubble-outline" size={48} color="#666" />
          <Text style={styles.emptyReviewsText}>No reviews yet</Text>
          <Text style={styles.emptyReviewsSubtext}>
            Be the first to review this spot!
          </Text>
        </View>
      ) : (
        reviews.map((review, index) => (
          <View key={index} style={styles.reviewItem}>
            <View style={styles.reviewHeader}>
              <View style={styles.avatarContainer}>
                <Ionicons name="person-circle-outline" size={40} color="#666" />
              </View>
              <View style={styles.reviewHeaderText}>
                <Text style={styles.authorName}>{review.reviewer_name}</Text>
                <Text style={styles.publishTime}>
                  {new Date(review.created_at).toLocaleDateString()}
                </Text>
              </View>
              {user && review.user_id === user.id && (
                <View style={styles.reviewActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleEditReview(review)}>
                    <Ionicons name="create-outline" size={20} color="#666" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleDeleteReview(review)}>
                    <Ionicons name="trash-outline" size={20} color="#666" />
                  </TouchableOpacity>
                </View>
              )}
            </View>
            {renderStars(review.rating)}
            <Text style={styles.reviewText}>{review.comment}</Text>
            {review.images && review.images.length > 0 && (
              <View style={styles.reviewImageWrapper}>
                <Image
                  source={{uri: review.images[0].signed_url}}
                  style={styles.reviewImage}
                  resizeMode="cover"
                />
              </View>
            )}
          </View>
        ))
      )}
      <WriteReviewModal
        visible={showWriteReviewModal}
        onClose={() => setShowWriteReviewModal(false)}
        spot={spot}
        user={user}
        setReviews={setReviews}
      />
      <EditReviewModal
        visible={showEditReviewModal}
        onClose={() => {
          setShowEditReviewModal(false);
          setSelectedReview(null);
        }}
        review={selectedReview}
        setReviews={setReviews}
        spot={spot}
      />
      <Modal
        visible={showDeleteModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowDeleteModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Delete Review</Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowDeleteModal(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <Text style={styles.modalSubtitle}>
                Are you sure you want to delete this review? This action cannot
                be undone.
              </Text>
            </View>
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalCancelButton]}
                onPress={() => setShowDeleteModal(false)}>
                <Text style={styles.modalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalDeleteButton]}
                onPress={confirmDeleteReview}>
                <Text
                  style={[
                    styles.modalButtonText,
                    styles.modalDeleteButtonText,
                  ]}>
                  Delete
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

// Create a new Tab navigator for the nested tabs
const ReviewsNestedTab = createMaterialTopTabNavigator();

const ReviewsTab = ({spot}: {spot: SpotDetails | null}) => (
  <View style={{flex: 1}}>
    <ReviewsNestedTab.Navigator
      screenOptions={{
        tabBarIndicatorStyle: {backgroundColor: '#ff6b00'}, // Different color for nested indicator
        tabBarStyle: {backgroundColor: '#fff1e0'}, // Match info box background
        tabBarLabelStyle: {fontWeight: 'bold'},
        tabBarActiveTintColor: '#ff6b00',
        tabBarInactiveTintColor: '#666',
        tabBarPressColor: '#ffe0b2',
        tabBarPressOpacity: 1,
      }}>
      <ReviewsNestedTab.Screen name="Google">
        {() => <GoogleReviewsTab spot={spot} />}
      </ReviewsNestedTab.Screen>
      <ReviewsNestedTab.Screen name="SpotSaver">
        {() => <SpotSaverReviewsTab spot={spot} />}
      </ReviewsNestedTab.Screen>
    </ReviewsNestedTab.Navigator>
  </View>
);

const SpotDetailsTabs = ({spot}: {spot: SpotDetails}) => (
  <Tab.Navigator
    screenOptions={{
      tabBarIndicatorStyle: {backgroundColor: '#ffb300'},
      tabBarStyle: {backgroundColor: '#fff', margin: 0, padding: 0},
      tabBarLabelStyle: {fontWeight: 'bold', margin: 0, padding: 0},
      tabBarActiveTintColor: '#ffb300',
      tabBarInactiveTintColor: '#000',
      tabBarPressColor: '#fff1e0',
      tabBarPressOpacity: 1,
    }}>
    <Tab.Screen name="Overview">{() => <OverviewTab spot={spot} />}</Tab.Screen>
    <Tab.Screen name="Reviews">{() => <ReviewsTab spot={spot} />}</Tab.Screen>
    <Tab.Screen name="Menu">{() => <MenuTab spot={spot} />}</Tab.Screen>
  </Tab.Navigator>
);

const CreateCollectionModal = ({
  visible,
  onClose,
  onSuccess,
}: {
  visible: boolean;
  onClose: () => void;
  onSuccess: (collection: Collection) => void;
}) => {
  const {user} = useUser();
  const [name, setName] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async () => {
    if (!user || !name.trim()) return;

    setIsCreating(true);
    try {
      const response = await apiService.createCollection(user.id, name.trim());
      onSuccess(response.data);
      setName('');
      onClose();
    } catch (error) {
      console.error('Error creating collection:', error);
      Alert.alert('Error', 'Failed to create collection');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}>
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={onClose}>
        <View
          style={styles.modalContent}
          onStartShouldSetResponder={() => true}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Create Collection</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.input}
            placeholder="Collection name"
            value={name}
            onChangeText={setName}
            autoFocus={true}
            maxLength={50}
          />
          <TouchableOpacity
            style={[
              styles.modalSaveButton,
              (!name.trim() || isCreating) && styles.modalSaveButtonDisabled,
            ]}
            onPress={handleCreate}
            disabled={!name.trim() || isCreating}>
            <Text style={styles.modalSaveButtonText}>
              {isCreating ? 'Creating...' : 'Create'}
            </Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const showToast = (message: string) => {
  if (Platform.OS === 'android') {
    ToastAndroid.show(message, ToastAndroid.SHORT);
  } else {
    // For iOS, you might want to use a custom toast component or Alert
    Alert.alert('Success', message);
  }
};

const SaveToCollectionModal = ({
  visible,
  onClose,
  place,
}: {
  visible: boolean;
  onClose: () => void;
  place: {place_id: string; name: string};
}) => {
  const {user} = useUser();
  const [selectedCollections, setSelectedCollections] = useState<string[]>([]);
  const [collectionsToRemoveFrom, setCollectionsToRemoveFrom] = useState<
    string[]
  >([]);
  const [collections, setCollections] = useState<CollectionWithSpots[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const fetchCollectionsAndSpots = async () => {
      if (!user) return;

      try {
        // Get all collections
        const collectionsResponse = await apiService.getUserCollections(
          user.id,
        );
        const userCollections = collectionsResponse.data;

        // Check each collection for the current spot
        const collectionsWithSpotInfo = await Promise.all(
          userCollections.map(async (collection: Collection) => {
            try {
              const spotsResponse = await apiService.getCollectionSpots(
                collection.collection_id,
              );
              const spots = spotsResponse.data;
              const hasSpot = spots.some(
                (spot: any) => spot.google_id === place.place_id,
              );
              return {...collection, hasSpot};
            } catch (error) {
              console.error(
                `Error checking spots for collection ${collection.collection_id}:`,
                error,
              );
              return {...collection, hasSpot: false};
            }
          }),
        );

        setCollections(collectionsWithSpotInfo);
      } catch (error) {
        console.error('Error fetching collections:', error);
        Alert.alert('Error', 'Failed to load collections');
      } finally {
        setLoading(false);
      }
    };

    if (visible) {
      setLoading(true);
      setSelectedCollections([]);
      setCollectionsToRemoveFrom([]);
      fetchCollectionsAndSpots();
    }
  }, [visible, user, place.place_id]);

  const handleCreateSuccess = (newCollection: Collection) => {
    setCollections(prev => [...prev, {...newCollection, hasSpot: false}]);
  };

  const toggleCollection = (collectionId: string, hasSpot: boolean) => {
    if (hasSpot) {
      // Toggle removal from collection
      setCollectionsToRemoveFrom(prev =>
        prev.includes(collectionId)
          ? prev.filter(id => id !== collectionId)
          : [...prev, collectionId],
      );
    } else {
      // Toggle adding to collection
      setSelectedCollections(prev =>
        prev.includes(collectionId)
          ? prev.filter(id => id !== collectionId)
          : [...prev, collectionId],
      );
    }
  };

  const handleSave = async () => {
    if (!user) return;
    if (
      selectedCollections.length === 0 &&
      collectionsToRemoveFrom.length === 0
    )
      return;

    setIsSaving(true);
    try {
      // First try to create the spot if we're adding to any collections
      if (selectedCollections.length > 0) {
        try {
          await apiService.createSpot({
            name: place.name,
            google_id: place.place_id,
          });
        } catch (error: any) {
          // Silently handle the case where spot already exists
          if (!error.response?.data?.detail?.includes('already exists')) {
            console.error('Error creating spot:', error);
            throw error;
          }
        }
      }

      // Add spot to selected collections
      await Promise.all(
        selectedCollections.map(collectionId =>
          apiService.addSpotToCollection(collectionId, place.place_id),
        ),
      );

      // Remove spot from collections
      await Promise.all(
        collectionsToRemoveFrom.map(collectionId =>
          apiService.removeSpotFromCollection(collectionId, place.place_id),
        ),
      );

      // Update the local state to reflect changes
      setCollections(prev =>
        prev.map(collection => ({
          ...collection,
          hasSpot:
            (collection.hasSpot &&
              !collectionsToRemoveFrom.includes(collection.collection_id)) ||
            selectedCollections.includes(collection.collection_id),
        })),
      );

      showToast('Successfully updated collections');
      onClose();
    } catch (error) {
      console.error('Error updating collections:', error);
      Alert.alert('Error', 'Failed to update collections');
    } finally {
      setIsSaving(false);
    }
  };

  const isCollectionSelected = (collection: CollectionWithSpots) => {
    if (collection.hasSpot) {
      return !collectionsToRemoveFrom.includes(collection.collection_id);
    }
    return selectedCollections.includes(collection.collection_id);
  };

  return (
    <>
      <Modal
        visible={visible}
        transparent={true}
        animationType="fade"
        onRequestClose={onClose}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={onClose}>
          <View
            style={styles.modalContent}
            onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Save to Collection</Text>
              <TouchableOpacity
                style={styles.createCollectionButton}
                onPress={() => setShowCreateModal(true)}>
                <Ionicons name="add" size={24} color="#FF9700" />
              </TouchableOpacity>
            </View>
            {loading ? (
              <ActivityIndicator
                size="large"
                color="#FF6B00"
                style={styles.loader}
              />
            ) : collections.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>No collections yet</Text>
                <Text style={styles.emptyStateSubtext}>
                  Create your first collection
                </Text>
              </View>
            ) : (
              <ScrollView style={styles.collectionsList}>
                {collections.map(collection => (
                  <TouchableOpacity
                    key={collection.collection_id}
                    style={styles.collectionItem}
                    onPress={() =>
                      toggleCollection(
                        collection.collection_id,
                        collection.hasSpot,
                      )
                    }>
                    <View style={styles.collectionItemContent}>
                      <Text style={styles.collectionName}>
                        {collection.name}
                      </Text>
                      {collection.hasSpot &&
                        !collectionsToRemoveFrom.includes(
                          collection.collection_id,
                        ) && (
                          <Text style={styles.savedText}>Already saved</Text>
                        )}
                      {collection.hasSpot &&
                        collectionsToRemoveFrom.includes(
                          collection.collection_id,
                        ) && (
                          <Text style={styles.removeText}>Will be removed</Text>
                        )}
                    </View>
                    <View
                      style={[
                        styles.checkbox,
                        isCollectionSelected(collection) &&
                          styles.checkboxSelected,
                        collection.hasSpot &&
                          collectionsToRemoveFrom.includes(
                            collection.collection_id,
                          ) &&
                          styles.checkboxRemove,
                      ]}>
                      {isCollectionSelected(collection) && (
                        <Ionicons name="checkmark" size={16} color="#FFF" />
                      )}
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
            {collections.length > 0 && (
              <TouchableOpacity
                style={[
                  styles.modalSaveButton,
                  ((selectedCollections.length === 0 &&
                    collectionsToRemoveFrom.length === 0) ||
                    isSaving) &&
                    styles.modalSaveButtonDisabled,
                ]}
                onPress={handleSave}
                disabled={
                  (selectedCollections.length === 0 &&
                    collectionsToRemoveFrom.length === 0) ||
                  isSaving
                }>
                <Text style={styles.modalSaveButtonText}>
                  {isSaving ? 'Saving...' : 'Save'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
      <CreateCollectionModal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={handleCreateSuccess}
      />
    </>
  );
};

const WriteReviewModal = ({
  visible,
  onClose,
  spot,
  user,
  setReviews,
}: {
  visible: boolean;
  onClose: () => void;
  spot: SpotDetails | null;
  user: any;
  setReviews: (reviews: any[]) => void;
}) => {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedImage, setSelectedImage] = useState<any>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const handleStarPress = (selectedRating: number) => {
    setRating(selectedRating);
  };

  const handleImageSelect = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        quality: 0.8,
      });

      if (result.didCancel || !result.assets || result.assets.length === 0) {
        return;
      }

      setSelectedImage(result.assets[0]);
    } catch (error) {
      console.error('Error selecting image:', error);
      Alert.alert('Error', 'Failed to select image');
    }
  };

  const handleRemoveImage = () => {
    setSelectedImage(null);
  };

  const handleSubmit = async () => {
    if (!spot || !user) return;
    if (rating === 0) {
      Alert.alert('Error', 'Please select a rating');
      return;
    }
    if (!comment.trim()) {
      Alert.alert('Error', 'Please write a review');
      return;
    }
    if (comment.trim().split(/\s+/).length > 300) {
      Alert.alert('Error', 'Review must be 300 words or less');
      return;
    }

    setIsSubmitting(true);
    try {
      // First create the review
      const reviewResponse = await apiService.createReview({
        comment: comment.trim(),
        rating,
        user_id: user.id,
        google_id: spot.id,
      });

      // If there's a selected image, upload it
      if (selectedImage) {
        try {
          setUploadingImage(true);

          // Get the file extension from the URI or use default
          const fileExtension =
            selectedImage.uri?.split('.').pop()?.toLowerCase() || 'jpg';
          const contentType = `image/${fileExtension}`;

          // Generate a unique filename
          const randomString = Math.random().toString(36).substring(2, 15);
          const filename = `review_${reviewResponse.data.review_id}_${randomString}.${fileExtension}`;

          console.log(
            'Getting signed URL for filename:',
            filename,
            'with content type:',
            contentType,
          );
          // Get signed URL
          const signedUrlResponse = await apiService.getReviewImageSignedUrl(
            filename,
            contentType,
          );
          console.log('Signed URL response:', signedUrlResponse.data);
          const {signed_url, public_url} = signedUrlResponse.data;

          // Upload to GCS
          console.log('Uploading to GCS with signed URL:', signed_url);
          try {
            // Create blob from image
            console.log('Creating blob from image URI:', selectedImage.uri);
            const response = await fetch(selectedImage.uri);
            const blob = await response.blob();
            console.log('Blob created:', {
              size: blob.size,
              type: blob.type,
            });

            // Upload to GCS using fetch
            const uploadResponse = await fetch(signed_url, {
              method: 'PUT',
              body: blob,
              headers: {
                'Content-Type': contentType,
              },
            });

            if (!uploadResponse.ok) {
              throw new Error(
                `Upload failed with status ${uploadResponse.status}`,
              );
            }

            console.log('GCS upload response:', uploadResponse);

            // Register the image with the review
            console.log('Registering image with review:', public_url);
            await apiService.registerReviewImage(
              reviewResponse.data.review_id,
              public_url,
            );
            console.log('Review image registered successfully');
          } catch (uploadError: any) {
            console.error('GCS upload error:', {
              error: uploadError,
              message: uploadError.message,
            });
            throw uploadError;
          }
        } catch (error: any) {
          console.error('Error processing review image:', {
            error,
            message: error.message,
            response: error.response?.data,
            status: error.response?.status,
          });
          Alert.alert(
            'Warning',
            'Review was posted but image upload failed. Please try adding the image later.',
          );
        } finally {
          setUploadingImage(false);
        }
      }

      onClose();
      // Refresh reviews
      const response = await apiService.getSpotReviews(spot.id);
      setReviews(response.data);
      showToast('Review submitted successfully');

      // Reset form state
      setRating(0);
      setComment('');
      setSelectedImage(null);
    } catch (error: any) {
      console.error('Error submitting review:', error);
      Alert.alert('Error', 'Failed to submit review');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStars = () => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <TouchableOpacity
          key={i}
          onPress={() => handleStarPress(i)}
          style={styles.modalStarButton}>
          <Ionicons
            name={i <= rating ? 'star' : 'star-outline'}
            size={32}
            color="#FFD700"
          />
        </TouchableOpacity>,
      );
    }
    return <View style={styles.modalStarsContainer}>{stars}</View>;
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}>
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={onClose}>
        <View
          style={styles.modalContent}
          onStartShouldSetResponder={() => true}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Write a Review</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          <View style={styles.modalBody}>
            <Text style={styles.modalSubtitle}>
              How would you rate this place?
            </Text>
            {renderStars()}
            <TextInput
              style={styles.reviewInput}
              placeholder="Write your review here..."
              value={comment}
              onChangeText={setComment}
              multiline
              maxLength={300}
              textAlignVertical="top"
            />
            <Text style={styles.wordCount}>
              {comment.trim().split(/\s+/).length}/300 words
            </Text>

            {selectedImage ? (
              <View style={styles.selectedImageContainer}>
                <Image
                  source={{uri: selectedImage.uri}}
                  style={styles.selectedImage}
                  resizeMode="cover"
                />
                <TouchableOpacity
                  style={styles.removeImageButton}
                  onPress={handleRemoveImage}>
                  <Ionicons name="close-circle" size={24} color="#fff" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.addImageButton}
                onPress={handleImageSelect}>
                <Ionicons name="camera-outline" size={24} color="#666" />
                <Text style={styles.addImageText}>Add a photo</Text>
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={[
              styles.modalSubmitButton,
              (rating === 0 ||
                !comment.trim() ||
                isSubmitting ||
                uploadingImage) &&
                styles.modalSubmitButtonDisabled,
            ]}
            onPress={handleSubmit}
            disabled={
              rating === 0 || !comment.trim() || isSubmitting || uploadingImage
            }>
            <Text style={styles.modalSubmitButtonText}>
              {isSubmitting || uploadingImage
                ? 'Submitting...'
                : 'Submit Review'}
            </Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const EditReviewModal = ({
  visible,
  onClose,
  review,
  setReviews,
  spot,
}: {
  visible: boolean;
  onClose: () => void;
  review: any | null;
  setReviews: (reviews: any[]) => void;
  spot: SpotDetails | null;
}) => {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedImage, setSelectedImage] = useState<any>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [existingImage, setExistingImage] = useState<any>(null);

  useEffect(() => {
    if (review) {
      setRating(review.rating);
      setComment(review.comment);
      setExistingImage(
        review.images && review.images.length > 0 ? review.images[0] : null,
      );
      setSelectedImage(null);
    }
  }, [review]);

  const handleStarPress = (selectedRating: number) => {
    setRating(selectedRating);
  };

  const handleImageSelect = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        quality: 0.8,
      });

      if (result.didCancel || !result.assets || result.assets.length === 0) {
        return;
      }

      setSelectedImage(result.assets[0]);
    } catch (error) {
      console.error('Error selecting image:', error);
      Alert.alert('Error', 'Failed to select image');
    }
  };

  const handleRemoveExistingImage = async () => {
    if (!existingImage) return;

    try {
      await apiService.deleteReviewImage(existingImage.image_id);
      setExistingImage(null);

      // Refresh reviews to reflect the change
      if (spot) {
        const response = await apiService.getSpotReviews(spot.id);
        setReviews(response.data);
      }
    } catch (error) {
      console.error('Error deleting review image:', error);
      Alert.alert('Error', 'Failed to delete image');
    }
  };

  const handleRemoveSelectedImage = () => {
    setSelectedImage(null);
  };

  const handleSubmit = async () => {
    if (!review) return;
    if (rating === 0) {
      Alert.alert('Error', 'Please select a rating');
      return;
    }
    if (!comment.trim()) {
      Alert.alert('Error', 'Please write a review');
      return;
    }
    if (comment.trim().split(/\s+/).length > 300) {
      Alert.alert('Error', 'Review must be 300 words or less');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiService.updateReview(review.review_id, {
        comment: comment.trim(),
        rating,
      });

      // If there's a selected image, upload it
      if (selectedImage) {
        try {
          setUploadingImage(true);

          // Get the file extension from the URI or use default
          const fileExtension =
            selectedImage.uri?.split('.').pop()?.toLowerCase() || 'jpg';
          const contentType = `image/${fileExtension}`;

          // Generate a unique filename
          const randomString = Math.random().toString(36).substring(2, 15);
          const filename = `review_${review.review_id}_${randomString}.${fileExtension}`;

          // Get signed URL
          const signedUrlResponse = await apiService.getReviewImageSignedUrl(
            filename,
            contentType,
          );
          const {signed_url, public_url} = signedUrlResponse.data;

          // Upload to GCS
          try {
            // Create blob from image
            const response = await fetch(selectedImage.uri);
            const blob = await response.blob();

            // Upload to GCS using fetch
            const uploadResponse = await fetch(signed_url, {
              method: 'PUT',
              body: blob,
              headers: {
                'Content-Type': contentType,
              },
            });

            if (!uploadResponse.ok) {
              throw new Error(
                `Upload failed with status ${uploadResponse.status}`,
              );
            }

            // Register the image with the review
            await apiService.registerReviewImage(review.review_id, public_url);
          } catch (uploadError: any) {
            console.error('GCS upload error:', uploadError);
            throw uploadError;
          }
        } catch (error: any) {
          console.error('Error processing review image:', error);
          Alert.alert(
            'Warning',
            'Review was updated but image upload failed. Please try adding the image later.',
          );
        } finally {
          setUploadingImage(false);
        }
      }

      onClose();
      // Refresh reviews
      if (spot) {
        const response = await apiService.getSpotReviews(spot.id);
        setReviews(response.data);
      }
      showToast('Review updated successfully');

      // Reset form state
      setRating(0);
      setComment('');
      setSelectedImage(null);
      setExistingImage(null);
    } catch (error) {
      console.error('Error updating review:', error);
      Alert.alert('Error', 'Failed to update review');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStars = () => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <TouchableOpacity
          key={i}
          onPress={() => handleStarPress(i)}
          style={styles.modalStarButton}>
          <Ionicons
            name={i <= rating ? 'star' : 'star-outline'}
            size={32}
            color="#FFD700"
          />
        </TouchableOpacity>,
      );
    }
    return <View style={styles.modalStarsContainer}>{stars}</View>;
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}>
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={onClose}>
        <View
          style={styles.modalContent}
          onStartShouldSetResponder={() => true}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Edit Review</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          <View style={styles.modalBody}>
            <Text style={styles.modalSubtitle}>
              How would you rate this place?
            </Text>
            {renderStars()}
            <TextInput
              style={styles.reviewInput}
              placeholder="Write your review here..."
              value={comment}
              onChangeText={setComment}
              multiline
              maxLength={300}
              textAlignVertical="top"
            />
            <Text style={styles.wordCount}>
              {comment.trim().split(/\s+/).length}/300 words
            </Text>

            {existingImage ? (
              <View style={styles.selectedImageContainer}>
                <Image
                  source={{uri: existingImage.signed_url}}
                  style={styles.selectedImage}
                  resizeMode="cover"
                />
                <TouchableOpacity
                  style={styles.removeImageButton}
                  onPress={handleRemoveExistingImage}>
                  <Ionicons name="close-circle" size={24} color="#fff" />
                </TouchableOpacity>
              </View>
            ) : selectedImage ? (
              <View style={styles.selectedImageContainer}>
                <Image
                  source={{uri: selectedImage.uri}}
                  style={styles.selectedImage}
                  resizeMode="cover"
                />
                <TouchableOpacity
                  style={styles.removeImageButton}
                  onPress={handleRemoveSelectedImage}>
                  <Ionicons name="close-circle" size={24} color="#fff" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.addImageButton}
                onPress={handleImageSelect}>
                <Ionicons name="camera-outline" size={24} color="#666" />
                <Text style={styles.addImageText}>Add a photo</Text>
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={[
              styles.modalSubmitButton,
              (rating === 0 ||
                !comment.trim() ||
                isSubmitting ||
                uploadingImage) &&
                styles.modalSubmitButtonDisabled,
            ]}
            onPress={handleSubmit}
            disabled={
              rating === 0 || !comment.trim() || isSubmitting || uploadingImage
            }>
            <Text style={styles.modalSubmitButtonText}>
              {isSubmitting || uploadingImage ? 'Updating...' : 'Update Review'}
            </Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const SpotDetailsScreen: React.FC<SpotDetailsScreenProps> = ({route}) => {
  // Call ALL hooks unconditionally at the top
  const {user} = useUser();
  const {width} = Dimensions.get('window');
  const [spot, setSpot] = useState<SpotDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [visited, setVisited] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [isSpotSaved, setIsSpotSaved] = useState(false);
  const [dbCategories, setDbCategories] = useState<string[]>([]);
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);

  // Define place potentially from route, could be undefined initially
  const place = route?.params?.place;

  // --- Callbacks defined early for dependency usage ---
  const checkIfSpotIsVisited = useCallback(async () => {
    if (!user || !place) return; // Check if place is defined

    try {
      const response = await apiService.checkSpotVisited(
        user.id,
        place.place_id,
      );
      setVisited(response.data);
    } catch (error) {
      console.error('Error checking visited status:', error);
    }
  }, [user, place]); // Add place to dependencies

  const checkIfSpotIsSaved = useCallback(async () => {
    if (!user || !place) return; // Check if place is defined

    try {
      const response = await apiService.checkSpotInUserCollections(
        user.id,
        place.place_id,
      );
      setIsSpotSaved(response.data);
    } catch (error) {
      console.error('Error checking if spot is saved:', error);
    }
  }, [user, place]); // Add place to dependencies

  // --- Category Fetching and Merging ---
  const fetchAndSetCategories = useCallback(async () => {
    if (!place) return;
    setLoading(true);
    try {
      // Fetch Google Place Details
      try {
        await apiService.createSpot({
          name: place.name,
          google_id: place.place_id,
        });
      } catch (error: any) {
        if (!error.response?.data?.detail?.includes('already exists')) {
          console.error('Error creating spot:', error);
          // Decide if we should stop here or continue
        }
      }

      const googleEndpoint = `https://places.googleapis.com/v1/places/${place.place_id}?key=${API_KEY}`;
      const googleResponse = await fetch(googleEndpoint, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-FieldMask':
            'id,displayName,priceRange,shortFormattedAddress,regularOpeningHours,nationalPhoneNumber,rating,photos,types,location,reviews',
          'X-Goog-Api-Key': API_KEY,
        },
      });
      const googleData = await googleResponse.json();
      setSpot(googleData);

      // Fetch DB Categories
      const dbCategoriesResponse = await apiService.getSpotDbCategories(
        place.place_id,
      );
      setDbCategories(dbCategoriesResponse.data.map((cat: any) => cat.name)); // Assuming API returns [{name: 'Category1'}, ...]

      // Fetch Visited and Saved status
      checkIfSpotIsVisited();
      checkIfSpotIsSaved();
    } catch (error) {
      console.error('Error fetching spot details or categories:', error);
      // Handle error appropriately (e.g., show error message)
    } finally {
      setLoading(false);
    }
  }, [place, checkIfSpotIsVisited, checkIfSpotIsSaved]); // Add dependencies

  const getAllSpotCategories = (): string[] => {
    const googleTypes = spot?.types || [];
    const allCats = new Set([...googleTypes, ...dbCategories]);
    return Array.from(allCats);
  };

  const handleVisitedPress = async () => {
    if (!user || !place) {
      // Check if place is defined
      Alert.alert('Error', 'Please log in to mark spots as visited');
      return;
    }

    setIsUpdating(true);
    try {
      if (!visited) {
        // First try to create the spot
        try {
          await apiService.createSpot({
            name: place.name,
            google_id: place.place_id,
          });
        } catch (error: any) {
          // If spot already exists, that's fine - continue with marking as visited
          if (!error.response?.data?.detail?.includes('already exists')) {
            throw error;
          }
        }

        // Then mark it as visited
        await apiService.markSpotAsVisited(user.id, place.place_id);
        setVisited(true);
      } else {
        // Remove from visited list
        await apiService.removeSpotFromVisited(user.id, place.place_id);
        setVisited(false);
      }
    } catch (error: any) {
      console.error('Error updating visited status:', error);
      Alert.alert(
        'Error',
        error.response?.data?.detail || 'Failed to update visited status',
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSavePress = () => {
    if (!user || !place) {
      // Check if place is defined
      Alert.alert('Error', 'Please log in to save spots to collections');
      return;
    }
    setShowSaveModal(true);
  };

  const handleSaveModalClose = () => {
    setShowSaveModal(false);
    // Recheck if spot is saved after modal closes
    checkIfSpotIsSaved();
  };

  const handleDirectionsPress = async () => {
    if (!spot || !spot.location || !spot.displayName?.text) {
      Alert.alert('Error', 'Location data is not available for this spot.');
      return;
    }

    const {latitude, longitude} = spot.location;
    const title = spot.displayName.text;

    if (Platform.OS === 'android') {
      ToastAndroid.show(
        'Google Maps will open, please wait...',
        ToastAndroid.SHORT,
      );
    }
    // Get current location before showing directions
    try {
      getCurrentLocation(
        async position => {
          try {
            await showLocation({
              latitude: latitude,
              longitude: longitude,
              sourceLatitude: position.latitude,
              sourceLongitude: position.longitude,
              title: title,
              googlePlaceId: spot.id,
              alwaysIncludeGoogle: true,
              dialogTitle: 'Open with...',
              dialogMessage: 'Choose an app to open directions',
              cancelText: 'Cancel',
              app: 'google-maps',
              appsWhiteList: ['google-maps', 'waze'],
              directionsMode: 'car',
            });
          } catch (error: any) {
            Alert.alert('Error', error.message || 'Could not open directions');
            console.error('Error opening directions:', error);
          }
        },
        () => {
          // If getting current location fails, try to open directions without source location
          Alert.alert('Warning', 'Could not get your current location');
          showLocation({
            latitude: latitude,
            longitude: longitude,
            title: title,
            googlePlaceId: spot.id,
            alwaysIncludeGoogle: true,
            dialogTitle: 'Open with...',
            dialogMessage: 'Choose an app to open directions',
            cancelText: 'Cancel',
            app: 'google-maps',
            appsWhiteList: ['google-maps', 'waze'],
          });
        },
      );
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Could not open directions');
      console.error('Error getting location:', error);
    }
  };

  useEffect(() => {
    fetchAndSetCategories();
  }, [fetchAndSetCategories]); // Use the combined fetch function

  // Now, perform the check and return early if needed
  if (!place) {
    console.error('SpotDetailsScreen rendered without required place data.');
    return (
      <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}>
        <Text>Spot information is missing.</Text>
      </View>
    );
  }

  // Construct image URL using the provided format
  const constructImageUrl = (photoName: string): string => {
    return `https://places.googleapis.com/v1/${photoName}/media?maxHeightPx=1000&maxWidthPx=1000&key=${API_KEY}`;
  };

  if (loading || !spot) {
    return <ActivityIndicator size="large" color="#FF6B00" style={{flex: 1}} />;
  }

  const images =
    spot.photos && spot.photos.length > 0
      ? spot.photos.map(p => constructImageUrl(p.name))
      : ['https://placehold.co/400x300?text=No+Image'];

  const formatPriceRangeObject = (priceRange: any): string => {
    if (!priceRange || !priceRange.startPrice) {
      return '';
    }

    if (!priceRange.endPrice) {
      return `RM ${priceRange.startPrice.units}++`;
    }

    return `RM ${priceRange.startPrice.units}-${priceRange.endPrice.units}`;
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.contentContainer}
        contentContainerStyle={styles.contentWrapper}>
        {/* Horizontal Scroll of Images */}
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={styles.imageScroll}
          nestedScrollEnabled={true}>
          {images.map((img, index) => (
            <Image
              key={index}
              source={{uri: img}}
              style={[styles.image, {width}]}
            />
          ))}
        </ScrollView>

        {/* Header / Basic Spot Info */}
        <View style={styles.headerSection}>
          <View style={styles.nameAndButtonRow}>
            <Text style={styles.spotName} numberOfLines={2}>
              {spot.displayName.text}
            </Text>
          </View>
          {/* Categories Chips */}
          {getAllSpotCategories().length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipsScrollView}
              contentContainerStyle={styles.chipsContainer}>
              {/* Process the full list once for correct filtering */}
              {processCategories(getAllSpotCategories()).map(
                (displayCategory, index) => {
                  // Find the original raw category for navigation (could be improved if needed)
                  // This assumes processCategories doesn't drastically change names/order
                  // A safer approach might involve mapping raw->display beforehand.
                  const rawCategory =
                    getAllSpotCategories().find(
                      rc =>
                        (processCategories([rc])[0] || rc) === displayCategory,
                    ) || displayCategory; // Fallback, might not be perfect

                  return (
                    <TouchableOpacity
                      key={`${displayCategory}-${index}`} // Use display name + index for key
                      style={styles.chip}
                      onPress={() =>
                        navigation.navigate('CategorySearch', {
                          category: rawCategory, // Still use raw category for search screen
                        })
                      }>
                      <Text style={styles.chipText}>{displayCategory}</Text>
                    </TouchableOpacity>
                  );
                },
              )}
              {/* Add Category Button */}
              <TouchableOpacity
                style={styles.addChipButton}
                onPress={() => setShowAddCategoryModal(true)}>
                <Ionicons name="add" size={12} color="#FF6B00" />
              </TouchableOpacity>
            </ScrollView>
          )}
          {spot.priceRange ? (
            <Text style={styles.price}>
              {formatPriceRangeObject(spot.priceRange)}
            </Text>
          ) : null}
          {/* Distance */}
          <Text style={styles.distance}>{place.distance} km away</Text>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={16} color="#FFD700" />
            <Text style={styles.rating}>
              {spot.rating ? spot.rating.toFixed(1) : '0.0'}
            </Text>
          </View>

          <View style={styles.actionButtonsRow}>
            <TouchableOpacity
              style={[styles.saveButton, isSpotSaved && styles.savedButton]}
              onPress={handleSavePress}>
              <Ionicons
                name={isSpotSaved ? 'bookmark' : 'bookmark-outline'}
                size={14}
                color="#FFF"
                style={{marginRight: -1}}
              />
              <Text style={styles.saveButtonText}>
                {isSpotSaved ? 'Saved' : 'Save'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.directionsButton}
              onPress={handleDirectionsPress}>
              <Ionicons
                name="navigate"
                size={14}
                color="#FF9700"
                style={{marginRight: -1}}
              />
              <Text style={styles.directionsButtonText}>Directions</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.visitedButton,
                visited && styles.visitedButtonActive,
              ]}
              onPress={handleVisitedPress}
              disabled={isUpdating}>
              <Ionicons
                name={visited ? 'checkmark' : 'checkmark-outline'}
                size={14}
                color={visited ? '#FFF' : '#4CAF50'}
                style={{marginRight: -1}}
              />
              <Text
                style={[
                  styles.visitedButtonText,
                  visited && styles.visitedButtonTextActive,
                ]}>
                {isUpdating
                  ? 'Updating...'
                  : visited
                  ? 'Visited'
                  : 'Mark as Visited'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Tabs Section */}
        <View style={styles.tabsSection}>
          <SpotDetailsTabs spot={spot} />
        </View>
      </ScrollView>

      <SaveToCollectionModal
        visible={showSaveModal}
        onClose={handleSaveModalClose}
        place={place}
      />
      {/* Add Category Modal */}
      <AddCategoryModal
        visible={showAddCategoryModal}
        onClose={() => setShowAddCategoryModal(false)}
        spot={spot}
        allExistingCategories={getAllSpotCategories()} // Pass combined list
        onCategoriesAdded={fetchAndSetCategories} // Pass refresh function
      />
    </View>
  );
};

export default SpotDetailsScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  imageScroll: {
    height: 300,
  },
  image: {
    height: 300,
    resizeMode: 'cover',
  },
  contentContainer: {
    flex: 1,
  },
  contentWrapper: {
    flexGrow: 1,
  },
  headerSection: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  nameAndButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  spotName: {
    fontSize: 26,
    fontWeight: 'bold',
    flex: 1,
    marginRight: 10,
    color: '#000',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    marginLeft: -4,
  },
  price: {
    fontSize: 16,
    color: '#000',
    marginBottom: 4,
  },
  distance: {
    fontSize: 16,
    color: '#000',
    marginBottom: 4,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  rating: {
    marginLeft: 4,
    fontSize: 16,
    color: '#000',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF9700',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  saveButtonText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
  directionsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderColor: '#FF9700',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  directionsButtonText: {
    color: '#FF9700',
    fontWeight: 'bold',
    fontSize: 14,
  },
  visitedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderColor: '#4CAF50',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 4,
  },
  visitedButtonActive: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  visitedButtonText: {
    color: '#4CAF50',
    fontWeight: 'bold',
    fontSize: 14,
  },
  visitedButtonTextActive: {
    color: '#ffffff',
  },
  tabsSection: {
    flex: 1,
    minHeight: 520,
  },
  tabContainer: {
    flex: 1,
    backgroundColor: '#ffb357',
    padding: 16,
    margin: 0,
  },
  infoBox: {
    backgroundColor: '#fff1e0',
    borderRadius: 30,
    padding: 15,
    marginBottom: 12,
    elevation: 15,
    shadowColor: '#2e2e2e',
  },
  infoBoxContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoTextWithIcon: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 14,
    color: '#333',
  },
  emptyTabText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  chip: {
    marginRight: 6,
    marginLeft: 4,
    backgroundColor: '#FF6B00',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  chipsScrollView: {
    marginBottom: 4,
    marginLeft: -4,
  },
  chipsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 16,
  },
  chipText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  addChipButton: {
    marginLeft: 8,
    backgroundColor: '#fff1e0', // Match chip background slightly lighter or contrast
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FF6B00',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hoursContainer: {
    flex: 1,
  },
  currentDayHours: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  openNowText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  weeklyHourText: {
    fontSize: 14,
    color: '#333',
    marginBottom: 4,
  },
  currentDayText: {
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    width: '90%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  createCollectionButton: {
    padding: 8,
  },
  collectionsList: {
    maxHeight: 300,
  },
  collectionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  collectionItemContent: {
    flex: 1,
  },
  collectionName: {
    fontSize: 16,
    color: '#333',
  },
  savedText: {
    fontSize: 12,
    color: '#4CAF50',
    marginTop: 2,
  },
  removeText: {
    fontSize: 12,
    color: '#DC3545',
    marginTop: 2,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#ddd',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#FF9700',
    borderColor: '#FF9700',
  },
  checkboxRemove: {
    backgroundColor: '#DC3545',
    borderColor: '#DC3545',
  },
  modalSaveButton: {
    backgroundColor: '#FF9700',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  modalSaveButtonDisabled: {
    backgroundColor: '#FFB74D',
  },
  modalSaveButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loader: {
    marginVertical: 20,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#666',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    marginBottom: 16,
  },
  closeButton: {
    padding: 8,
  },
  savedButton: {
    backgroundColor: '#4CAF50',
  },
  nestedTabContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  overallRatingContainer: {
    alignItems: 'center',
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    backgroundColor: '#fff1e0',
    paddingHorizontal: 16,
  },
  overallRatingText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#333',
    // marginBottom: 4,
  },
  ratingAndCountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  reviewCountText: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
  },
  writeReviewButton: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FF9700',
  },
  writeReviewButtonText: {
    color: '#FF9700',
    fontWeight: 'bold',
    fontSize: 14,
  },
  reviewItem: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  authorImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  avatarContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  reviewHeaderText: {
    flex: 1,
  },
  authorName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  publishTime: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  starsContainer: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewText: {
    marginTop: 8,
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  modalBody: {
    marginBottom: 16,
  },
  modalSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 16,
  },
  modalStarsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 16,
  },
  modalStarButton: {
    padding: 8,
  },
  reviewInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    minHeight: 120,
    marginBottom: 8,
    fontSize: 16,
  },
  wordCount: {
    fontSize: 12,
    color: '#666',
    textAlign: 'right',
  },
  modalSubmitButton: {
    backgroundColor: '#FF9700',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalSubmitButtonDisabled: {
    backgroundColor: '#FFB74D',
  },
  modalSubmitButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  reviewActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    padding: 4,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 16,
  },
  modalButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    minWidth: 100,
    alignItems: 'center',
  },
  modalCancelButton: {
    backgroundColor: '#f0f0f0',
  },
  modalDeleteButton: {
    backgroundColor: '#ff4444',
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalDeleteButtonText: {
    color: '#fff',
  },
  emptyMenuContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyMenuText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyMenuSubtext: {
    fontSize: 14,
    color: '#666',
  },
  menuScrollView: {
    flex: 1,
    height: '100%',
  },
  menuScrollViewContent: {
    paddingBottom: 10,
    paddingHorizontal: 5,
  },
  menuImageContainer: {
    width: '100%',
    marginBottom: 16,
    backgroundColor: '#fff',
    borderRadius: 4,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.1,
    shadowRadius: 2,
    overflow: 'hidden',
  },
  menuImage: {
    // Remove height and aspectRatio
    // width: '100%', // Width is now set dynamically
  },
  imageLoader: {
    position: 'absolute',
  },
  imageErrorContainer: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageErrorText: {
    marginTop: 8,
    color: '#DC3545',
  },
  emptyReviewsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    marginTop: 20,
  },
  emptyReviewsText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyReviewsSubtext: {
    fontSize: 14,
    color: '#666',
  },
  contributeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF9700',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginHorizontal: 5,
    marginBottom: 16,
    gap: 8,
  },
  contributeButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  selectedImageContainer: {
    marginTop: 16,
    width: '100%',
    height: 200,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  selectedImage: {
    width: '100%',
    height: '100%',
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 12,
    padding: 4,
  },
  addImageButton: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    borderStyle: 'dashed',
  },
  addImageText: {
    marginLeft: 8,
    fontSize: 16,
    color: '#666',
  },
  reviewImageWrapper: {
    marginTop: 12,
    marginBottom: 8,
    borderRadius: 8,
    padding: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.2,
    shadowRadius: 2,
    backgroundColor: '#f0f0f0',
  },
  reviewImage: {
    width: '100%',
    height: 200,
  },
  phoneNumberText: {
    color: '#FF9700',
    textDecorationLine: 'underline',
  },
  // Styles copied/adapted from SearchScreen for AddCategoryModal
  filterModalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    width: '90%',
    maxWidth: 400,
    maxHeight: '80%',
  },
  filterModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  filterModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  categoryScrollView: {
    maxHeight: 400,
    marginBottom: 16,
  },
  categoryScrollContent: {
    flexGrow: 1,
  },
  categoryGroup: {
    marginBottom: 16,
  },
  categoryGroupTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
    paddingHorizontal: 4, // Added padding
  },
  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'flex-start',
  },
  categoryChip: {
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  selectedCategoryChip: {
    backgroundColor: '#FF6B00',
    borderColor: '#FF6B00',
  },
  categoryChipText: {
    color: '#333',
    fontSize: 14,
    fontWeight: '500',
  },
  selectedCategoryChipText: {
    color: '#fff',
  },
  filterModalButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  filterModalButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    minWidth: 100, // Added minWidth
    alignItems: 'center', // Added align
  },
  applyButton: {
    backgroundColor: '#FF6B00',
  },
  applyButtonText: {
    color: '#fff',
    fontWeight: '500',
  },
  noAvailableCategoriesText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    paddingVertical: 20,
  },
});

// Define category groups similar to SearchScreen
const categoryGroups = {
  'Cuisine Type': [
    'afghani_restaurant',
    'african_restaurant',
    'american_restaurant',
    'asian_restaurant',
    'brazilian_restaurant',
    'chinese_restaurant',
    'french_restaurant',
    'greek_restaurant',
    'indian_restaurant',
    'indonesian_restaurant',
    'italian_restaurant',
    'japanese_restaurant',
    'korean_restaurant',
    'lebanese_restaurant',
    'mediterranean_restaurant',
    'mexican_restaurant',
    'middle_eastern_restaurant',
    'spanish_restaurant',
    'thai_restaurant',
    'turkish_restaurant',
    'vietnamese_restaurant',
  ],
  'Dietary Preferences': ['vegan_restaurant', 'vegetarian_restaurant'],
  'Restaurant Type': [
    'bar_and_grill',
    'barbecue_restaurant',
    'breakfast_restaurant',
    'brunch_restaurant',
    'buffet_restaurant',
    'fine_dining_restaurant',
    'fast_food_restaurant',
    'seafood_restaurant',
    'steak_house',
  ],
  Specialty: [
    'pizza_restaurant',
    'hamburger_restaurant',
    'sushi_restaurant',
    'ramen_restaurant',
  ],
  'Cafes & Desserts': [
    'cafe',
    'coffee_shop',
    'bakery',
    'dessert_restaurant',
    'dessert_shop',
    'ice_cream_shop',
    'tea_house',
  ],
  'Bars & Pubs': ['bar', 'pub', 'wine_bar'],
};

// Function to get all categories flat
const getAllCategories = () => {
  return Object.values(categoryGroups).flat();
};

// Function to format category name
const formatCategoryName = (category: string) => {
  return category
    .split('_')
    .filter(word => word !== 'restaurant')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const AddCategoryModal = ({
  visible,
  onClose,
  spot,
  allExistingCategories,
  onCategoriesAdded,
}: {
  visible: boolean;
  onClose: () => void;
  spot: SpotDetails | null;
  allExistingCategories: string[]; // Pass combined categories
  onCategoriesAdded: () => void; // Callback to refresh
}) => {
  const [tempSelectedCategories, setTempSelectedCategories] = useState<
    Set<string>
  >(new Set());
  const [isAddingCategories, setIsAddingCategories] = useState(false); // Loading state for adding

  const allCategories = getAllCategories();
  // Use allExistingCategories passed from parent
  const existingCategories = new Set(allExistingCategories);
  const availableCategories = allCategories.filter(
    cat => !existingCategories.has(cat),
  );

  // Group available categories for display
  const availableCategoryGroups = Object.entries(categoryGroups).reduce(
    (acc, [groupName, categories]) => {
      const groupAvailable = categories.filter(cat =>
        availableCategories.includes(cat),
      );
      if (groupAvailable.length > 0) {
        acc[groupName] = groupAvailable;
      }
      return acc;
    },
    {} as Record<string, string[]>,
  );

  useEffect(() => {
    // Clear selection when modal opens
    if (visible) {
      setTempSelectedCategories(new Set());
    }
  }, [visible]);

  const handleCategorySelect = (category: string) => {
    setTempSelectedCategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(category)) {
        newSet.delete(category);
      } else {
        newSet.add(category);
      }
      return newSet;
    });
  };

  const handleAddCategories = async () => {
    if (!spot) return;
    const categoriesToAdd = Array.from(tempSelectedCategories);
    if (categoriesToAdd.length === 0) return;

    setIsAddingCategories(true);
    try {
      // Call API for each category, formatting the name first
      await Promise.all(
        categoriesToAdd.map(category => {
          const formattedName = formatCategoryName(category); // Format for API
          return apiService.addCategoryToSpot(spot.id, formattedName);
        }),
      );

      showToast('Categories added successfully!');
      onCategoriesAdded(); // Trigger refresh in parent component
      onClose(); // Close the modal
    } catch (error) {
      console.error('Error adding categories:', error);
      Alert.alert('Error', 'Failed to add categories.');
    } finally {
      setIsAddingCategories(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.filterModalContent}>
          <View style={styles.filterModalHeader}>
            <Text style={styles.filterModalTitle}>Add Categories</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#333" />
            </TouchableOpacity>
          </View>
          <ScrollView
            style={styles.categoryScrollView}
            contentContainerStyle={styles.categoryScrollContent}>
            {Object.entries(availableCategoryGroups).length > 0 ? (
              Object.entries(availableCategoryGroups).map(
                ([groupName, categories]) => (
                  <View key={groupName} style={styles.categoryGroup}>
                    <Text style={styles.categoryGroupTitle}>{groupName}</Text>
                    <View style={styles.categoryContainer}>
                      {categories.map(category => (
                        <TouchableOpacity
                          key={category}
                          style={[
                            styles.categoryChip,
                            tempSelectedCategories.has(category) &&
                              styles.selectedCategoryChip,
                          ]}
                          onPress={() => handleCategorySelect(category)}>
                          <Text
                            style={[
                              styles.categoryChipText,
                              tempSelectedCategories.has(category) &&
                                styles.selectedCategoryChipText,
                            ]}>
                            {formatCategoryName(category)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                ),
              )
            ) : (
              <Text style={styles.noAvailableCategoriesText}>
                No more categories available to add.
              </Text>
            )}
          </ScrollView>
          <View style={styles.filterModalButtons}>
            <TouchableOpacity
              style={[styles.filterModalButton, styles.modalCancelButton]}
              onPress={onClose}>
              <Text style={styles.modalButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.filterModalButton,
                styles.applyButton,
                tempSelectedCategories.size === 0 &&
                  styles.modalSaveButtonDisabled, // Reuse disabled style
              ]}
              onPress={handleAddCategories}
              disabled={
                tempSelectedCategories.size === 0 || isAddingCategories
              }>
              <Text style={styles.applyButtonText}>
                {isAddingCategories ? 'Adding...' : 'Add'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};
