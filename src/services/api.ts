import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {API_URL} from '../config/api.config';

// Create an axios instance with default config
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor for authentication
api.interceptors.request.use(
  async config => {
    const token = await AsyncStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  error => {
    console.error('Request Error:', error);
    return Promise.reject(error);
  },
);

// Add response interceptor for error handling
api.interceptors.response.use(
  response => response,
  async error => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      await AsyncStorage.removeItem('access_token');
      // You might want to add navigation logic here
    }
    return Promise.reject(error);
  },
);

export const apiService = {
  // User endpoints
  createUser: (userData: {
    username: string;
    email: string;
    first_name: string;
    last_name: string;
    gender: string;
    password: string;
  }) => api.post('/users/', userData),

  login: async (username: string, password: string) => {
    const response = await api.post(
      '/users/login',
      `username=${username}&password=${password}`,
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      },
    );

    // Store the token
    if (response.data.access_token) {
      await AsyncStorage.setItem('access_token', response.data.access_token);
    }

    return response;
  },

  verifyToken: () => api.get('/users/me'),

  // Spots endpoints
  getSpots: () => api.get('/spots'),

  // Get spot by ID
  getSpotById: (id: string) => api.get(`/spots/${id}`),

  // Create new spot
  createSpot: (spotData: {name: string; google_id: string}) =>
    api.post('/spots', spotData),

  // Update spot
  updateSpot: (id: string, spotData: any) => api.put(`/spots/${id}`, spotData),

  // Delete spot
  deleteSpot: (id: string) => api.delete(`/spots/${id}`),

  // Mark spot as visited for user
  markSpotAsVisited: (userId: string, spotId: string) =>
    api.post(`/users/${userId}/visited-spots/${spotId}`),

  // Remove spot from visited for user
  removeSpotFromVisited: (userId: string, spotId: string) =>
    api.delete(`/users/${userId}/visited-spots/${spotId}`),

  // Get user's visited spots
  getVisitedSpots: (userId: string) =>
    api.get(`/users/${userId}/visited-spots?skip=0&limit=100`),

  // Check if spot is visited by user
  checkSpotVisited: (userId: string, googleId: string) =>
    api.get(`/users/${userId}/visited-spots/${googleId}/check`),

  // Get user's collections
  getUserCollections: (userId: string) =>
    api.get(`/collections/user/${userId}/collections?skip=0&limit=100`),

  // Create a new collection
  createCollection: (userId: string, name: string) =>
    api.post(`/collections/user/${userId}`, {name}),

  // Get spots in a collection
  getCollectionSpots: (collectionId: string) =>
    api.get(`/collections/${collectionId}/spots?skip=0&limit=100`),

  // Update collection name
  updateCollection: (collectionId: string, name: string) =>
    api.put(`/collections/${collectionId}`, {name}),

  // Add spot to collection
  addSpotToCollection: (collectionId: string, googlePlaceId: string) =>
    api.post(`/collections/${collectionId}/spots/google/${googlePlaceId}`, ''),

  // Remove spot from collection
  removeSpotFromCollection: (collectionId: string, googlePlaceId: string) =>
    api.delete(`/collections/${collectionId}/spots/google/${googlePlaceId}`),

  // Check if spot exists in any of user's collections
  checkSpotInUserCollections: (userId: string, googlePlaceId: string) =>
    api.get(`/collections/user/${userId}/has-spot/${googlePlaceId}`),

  // Delete collection
  deleteCollection: (collectionId: string) =>
    api.delete(`/collections/${collectionId}`),

  // Get spot reviews
  getSpotReviews: (spotId: string) => api.get(`/spots/${spotId}/reviews`),

  // Create a review
  createReview: (reviewData: {
    comment: string;
    rating: number;
    user_id: string;
    google_id: string;
  }) => api.post('/reviews/', reviewData),

  // Update a review
  updateReview: (
    reviewId: string,
    reviewData: {
      comment: string;
      rating: number;
    },
  ) => api.put(`/reviews/${reviewId}`, reviewData),

  // Delete a review
  deleteReview: (reviewId: string) => api.delete(`/reviews/${reviewId}`),

  // Get menu images for a spot
  getSpotMenuImages: (googleId: string) =>
    api.get(`/menus/spot/google/${googleId}?skip=0&limit=100`),

  // Get spot categories from DB
  getSpotDbCategories: (googleId: string) =>
    api.get(`/spots/google/${googleId}/categories`),

  // Add category to spot
  addCategoryToSpot: (googleId: string, categoryName: string) =>
    api.post(`/categories/spot/${googleId}?category_name=${encodeURIComponent(categoryName)}`),

  // Get signed URL for menu image upload
  getSignedUrl: (filename: string, contentType: string) =>
    api.post('/upload/menu/signed-url', {
      filename,
      content_type: contentType,
    }),

  // Get signed URL for review image upload
  getReviewImageSignedUrl: (filename: string, contentType: string) =>
    api.post('/upload/review/signed-url', {
      filename,
      content_type: contentType,
    }),

  // Register review image after GCS upload
  registerReviewImage: (reviewId: string, imageUrl: string) =>
    api.post('/review-images/', {
      review_id: reviewId,
      image_url: imageUrl,
    }),

  // Register menu image after GCS upload
  registerMenuImage: (googleId: string, imageUrl: string) =>
    api.post('/menus/', {
      google_id: googleId,
      image_url: imageUrl,
    }),

  // Delete review image
  deleteReviewImage: (imageId: string) =>
    api.delete(`/review-images/${imageId}`),

  // Upload image to GCS using signed URL
  uploadImageToGCS: (signedUrl: string, file: Blob | ArrayBuffer | FormData) =>
    axios.put(signedUrl, file, {
      headers: {
        'Content-Type':
          file instanceof Blob ? file.type : 'multipart/form-data',
      },
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
    }),

  // Update user profile
  updateUser: (
    userId: string,
    userData: {
      username: string;
      email: string;
      first_name: string;
      last_name: string;
      gender: string;
    },
  ) => api.put(`/users/${userId}`, userData),

  // Update user password
  updatePassword: (
    userId: string,
    passwordData: {
      old_password: string;
      new_password: string;
    },
  ) => api.put(`/users/${userId}/password`, passwordData),
};

export default apiService;
