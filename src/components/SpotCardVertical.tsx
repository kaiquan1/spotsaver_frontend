import React from 'react';
import {View, Text, Image, StyleSheet, TouchableOpacity} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../navigation/AppNavigator';
import {Restaurant} from './SpotCard';

interface SpotCardVerticalProps {
  restaurant: Restaurant;
  onDelete?: () => void;
}

const SpotCardVertical: React.FC<SpotCardVerticalProps> = ({
  restaurant,
  onDelete,
}) => {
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
        <Image style={styles.cardImage} source={{uri: restaurant.imageUrl}} />
        <View style={styles.cardContent}>
          <View style={styles.textContent}>
            <Text style={styles.title} numberOfLines={1}>
              {restaurant.name}
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {restaurant.categories.slice(0, 2).join(', ')}
            </Text>
            <Text style={styles.distance}>{restaurant.distance} km away</Text>
            {restaurant.priceRange && (
              <Text style={styles.price}>{formatPriceRange()}</Text>
            )}
          </View>
          <View style={styles.ratingContainer}>
            <View style={styles.ratingRow}>
              <Ionicons
                name="star"
                size={16}
                color="#FFD700"
                style={{marginRight: 4}}
              />
              <Text style={styles.rating}>{restaurant.rating}</Text>
            </View>
          </View>
        </View>
        {onDelete && (
          <TouchableOpacity
            onPress={onDelete}
            style={styles.deleteButton}
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
            <Ionicons name="close-circle" size={24} color="#DC3545" />
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    marginHorizontal: 16,
    marginVertical: 8,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'visible',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 9,
    height: 110,
    position: 'relative',
  },
  cardImage: {
    width: 100,
    height: '100%',
    resizeMode: 'cover',
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
  },
  cardContent: {
    flex: 1,
    flexDirection: 'row',
    padding: 10,
  },
  textContent: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
    color: '#000',
    maxWidth: '90%',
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
  price: {
    fontSize: 14,
    color: '#666',
  },
  ratingContainer: {
    justifyContent: 'center',
    marginLeft: 8,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rating: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  deleteButton: {
    position: 'absolute',
    top: 5,
    right: 5,
    padding: 4,
    zIndex: 1,
  },
});

export default SpotCardVertical;
