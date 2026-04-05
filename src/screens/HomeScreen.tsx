import React, {useState, useEffect, useCallback, useMemo} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import SpotListHorizontal from '../components/SpotListHorizontal';
import {RouteProp, useNavigation} from '@react-navigation/native';
import {RootStackParamList} from '../navigation/AppNavigator';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import Ionicons from 'react-native-vector-icons/Ionicons';

type TabParamList = {
  Home: {
    firstName: string;
    isFirstLogin: boolean;
  };
  Search: {refresh?: boolean} | undefined;
  Collections: undefined;
  Profile: undefined;
  Map: undefined;
  Test: undefined;
};

type HomeScreenRouteProp = RouteProp<TabParamList, 'Home'>;

type HomeScreenNavigationProp = BottomTabNavigationProp<TabParamList, 'Home'>;

interface HomeScreenProps {
  route: HomeScreenRouteProp;
}

const HomeScreen: React.FC<HomeScreenProps> = ({route}) => {
  const {firstName} = route.params;
  const [refreshing, setRefreshing] = useState(false);
  const [refetchKey, setRefetchKey] = useState(0);
  const [recommendedCategory, setRecommendedCategory] = useState('');
  const navigation = useNavigation<HomeScreenNavigationProp>();

  const categories = useMemo(
    () => [
      'italian_restaurant',
      'japanese_restaurant',
      'chinese_restaurant',
      'indian_restaurant',
      // 'mexican_restaurant',
      'thai_restaurant',
      'korean_restaurant',
    ],
    [],
  );

  const getRandomCategory = useCallback(() => {
    const randomIndex = Math.floor(Math.random() * categories.length);
    return categories[randomIndex];
  }, [categories]);

  useEffect(() => {
    setRecommendedCategory(getRandomCategory());
  }, [refetchKey, getRandomCategory]);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    setRefetchKey(prev => prev + 1);
    setTimeout(() => {
      setRefreshing(false);
    }, 2000);
  }, []);

  const handleCategoryPress = (category: string) => {
    navigation
      .getParent<NativeStackNavigationProp<RootStackParamList>>()
      ?.navigate('CategorySearch', {category});
  };

  const formatCategoryName = (category: string) => {
    return category
      .split('_')
      .filter(word => word !== 'restaurant')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#FFC38C', '#FF9B7B']}
        style={styles.contentBackground}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#fff"
              titleColor="#fff"
            />
          }>
          <View style={styles.headerContainer}>
            <LinearGradient
              colors={['#FFDCA8', '#FE9346']}
              start={{x: 0, y: 0}}
              end={{x: 0, y: 1}}
              style={styles.header}>
              <View style={styles.welcomeContainer}>
                <Text style={styles.welcomeText}>
                  Hello, <Text style={styles.nameText}>{firstName}!</Text> 👋
                </Text>
              </View>
            </LinearGradient>
          </View>

          <View style={[styles.section, {marginTop: 0}]}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Near You</Text>
              <TouchableOpacity
                style={styles.viewMoreButton}
                onPress={() => navigation.navigate('Search', {refresh: true})}>
                <Text style={styles.viewMoreButtonText}>View More</Text>
                <Ionicons
                  name="chevron-forward-outline"
                  size={14}
                  color="#FF6B00"
                  style={{marginLeft: 3}}
                />
              </TouchableOpacity>
            </View>
            <SpotListHorizontal key={refetchKey} />
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recommended For You</Text>
              <TouchableOpacity
                style={styles.viewMoreButton}
                onPress={() =>
                  navigation
                    .getParent<NativeStackNavigationProp<RootStackParamList>>()
                    ?.navigate('CategorySearch', {
                      category: recommendedCategory,
                    })
                }>
                <Text style={styles.viewMoreButtonText}>View More</Text>
                <Ionicons
                  name="chevron-forward-outline"
                  size={14}
                  color="#FF6B00"
                  style={{marginLeft: 3}}
                />
              </TouchableOpacity>
            </View>
            <Text style={styles.sectionSubtitle}>
              {formatCategoryName(recommendedCategory)} Restaurants
            </Text>
            <SpotListHorizontal
              key={refetchKey}
              restaurantType={recommendedCategory}
              radius={10000}
            />
          </View>

          <View style={[styles.section, {marginBottom: 20}]}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Find More Categories</Text>
              <TouchableOpacity
                style={styles.viewMoreButton}
                onPress={() =>
                  navigation
                    .getParent<NativeStackNavigationProp<RootStackParamList>>()
                    ?.navigate('AllCategories')
                }>
                <Text style={styles.viewMoreButtonText}>View More</Text>
                <Ionicons
                  name="chevron-forward-outline"
                  size={14}
                  color="#FF6B00"
                  style={{marginLeft: 3}}
                />
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoriesContainer}>
              {categories.map((category, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.categoryChip}
                  onPress={() => handleCategoryPress(category)}>
                  <Text style={styles.categoryChipText}>
                    {formatCategoryName(category)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </ScrollView>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  headerContainer: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    marginBottom: 20,
  },
  header: {
    width: '100%',
    height: 90,
  },
  contentBackground: {
    flex: 1,
  },
  welcomeContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  welcomeText: {
    fontSize: 28,
    fontWeight: '600',
    color: '#fff',
    lineHeight: 34,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: {width: 0, height: 1},
    textShadowRadius: 3,
  },
  nameText: {
    fontWeight: '700',
  },
  section: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: '#333',
    // marginBottom: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  viewMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderColor: '#FF6B00',
    borderWidth: 1.5,
    borderRadius: 20,
    paddingVertical: 2,
    paddingHorizontal: 8,
    marginLeft: 10,
  },
  viewMoreButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FF6B00',
  },
  sectionSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 12,
    paddingHorizontal: 20,
  },
  categoriesContainer: {
    paddingHorizontal: 20,
    gap: 8,
  },
  categoryChip: {
    backgroundColor: '#FF6B00',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  categoryChipText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
});

export default HomeScreen;
