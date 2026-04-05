import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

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
  'Dietary Preferences': [
    'vegan_restaurant',
    'vegetarian_restaurant',
  ],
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
  'Specialty': [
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
  'Bars & Pubs': [
    'bar',
    'pub',
    'wine_bar',
  ],
};

// Define navigation prop type for this screen
type AllCategoriesScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'AllCategories'>;

const AllCategoriesScreen = () => {
  const navigation = useNavigation<AllCategoriesScreenNavigationProp>();

  const formatCategoryName = (category: string) => {
    return category
      .split('_')
      .filter(word => word !== 'restaurant') // Remove 'restaurant' part for display
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const handleCategoryPress = (category: string) => {
    navigation.navigate('CategorySearch', { category });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>All Categories</Text>
      </View>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {Object.entries(categoryGroups).map(([groupName, categories]) => (
          <View key={groupName} style={styles.categoryGroup}>
            <Text style={styles.categoryGroupTitle}>{groupName}</Text>
            <View style={styles.categoryContainer}>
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
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  backButton: {
    padding: 4,
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  scrollContent: {
    padding: 16,
  },
  categoryGroup: {
    marginBottom: 24,
  },
  categoryGroupTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'flex-start',
  },
  categoryChip: {
    backgroundColor: '#FF6B00', // Use white background like filter modal unselected chips
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20, // Make them pill-shaped
    borderWidth: 1,
    borderColor: '#ddd', // Use subtle border
  },
  categoryChipText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
});

export default AllCategoriesScreen;