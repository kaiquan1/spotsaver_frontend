import React from 'react';
import {View, Text, Image, StyleSheet, TouchableOpacity} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../navigation/AppNavigator';

export interface Restaurant {
  id: string;
  name: string;
  categories: string[];
  distance: string;
  rating: number;
  price_range: string;
  imageUrl: string;
  priceRange?: {
    startPrice: {
      currencyCode: string;
      units: string;
    };
    endPrice?: {
      currencyCode: string;
      units: string;
    };
  };
}

interface SpotCardProps {
  restaurant: Restaurant;
}

const SpotCard: React.FC<SpotCardProps> = ({restaurant}) => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const formatPriceRange = () => {
    if (!restaurant.priceRange) return '';

    const {startPrice, endPrice} = restaurant.priceRange;

    if (endPrice) {
      return `RM ${startPrice.units}-${endPrice.units}`;
    }
    return `RM ${startPrice.units}++`;
  };

  const handlePress = () => {
    navigation.navigate('SpotDetailsScreen', {
      place: {
        place_id: restaurant.id,
        name: restaurant.name,
        distance: restaurant.distance,
      },
    });
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.8}
      style={styles.cardContainer}>
      <View style={styles.card}>
        {/* Top image section */}
        <Image style={styles.cardImage} source={{uri: restaurant.imageUrl}} />

        {/* Text section */}
        <View style={styles.cardContent}>
          <Text style={styles.title} numberOfLines={2} ellipsizeMode="tail">
            {restaurant.name}
          </Text>
          <Text style={styles.subtitle} numberOfLines={2}>
            {restaurant.categories.slice(0, 2).join(', ')}
          </Text>

          <Text style={styles.distance}>{restaurant.distance} km away</Text>
          {restaurant.priceRange && (
            <Text style={styles.price}>{formatPriceRange()}</Text>
          )}
        </View>

        <View style={styles.ratingRow}>
          <Ionicons
            name="star"
            size={18}
            color="#FFD700"
            style={{marginRight: 4}}
          />
          <Text style={styles.rating}>{restaurant.rating}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default SpotCard;

const styles = StyleSheet.create({
  cardContainer: {
    margin: 8,
  },
  card: {
    width: 200,
    height: 260, // Fixed height for all cards
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'visible', // Allow shadow to show
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 3},
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 8,
  },
  cardImage: {
    width: '100%',
    height: 120,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    resizeMode: 'cover',
  },
  cardContent: {
    padding: 10,
    position: 'relative',
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
    color: '#000',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  distance: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  ratingRow: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rating: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  price: {
    fontSize: 14,
    color: '#666',
  },
});
