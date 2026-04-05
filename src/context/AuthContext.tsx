import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiService from '../services/api';
import {useNavigation, CommonActions} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../navigation/AppNavigator';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  verifyToken: () => Promise<void>;
  logout: () => Promise<void>;
}

interface AuthProviderProps {
  children: React.ReactNode;
  setUser: (
    user: {
      id: string;
      username: string;
      firstName: string;
      lastName: string;
      email: string;
      gender: string;
    } | null,
  ) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<AuthProviderProps> = ({
  children,
  setUser,
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const navigation = useNavigation<NavigationProp>();

  const verifyToken = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      if (!token) {
        setIsAuthenticated(false);
        setUser(null);
        navigation.dispatch(
          CommonActions.reset({
            index: 0,
            routes: [{name: 'Welcome'}],
          }),
        );
        return;
      }

      const response = await apiService.verifyToken();
      if (response.data) {
        console.log('Token verification response:', response.data);
        setIsAuthenticated(true);
        // Store user data in UserContext
        const userData = {
          id: response.data.user_id,
          username: response.data.username,
          firstName: response.data.first_name,
          lastName: response.data.last_name,
          email: response.data.email,
          gender: response.data.gender,
        };
        console.log('Setting user data:', userData);
        setUser(userData);
        navigation.dispatch(
          CommonActions.reset({
            index: 0,
            routes: [
              {
                name: 'AppTabs',
                params: {
                  firstName: response.data.first_name,
                },
              },
            ],
          }),
        );
      }
    } catch (error) {
      setIsAuthenticated(false);
      setUser(null);
      await AsyncStorage.removeItem('access_token');
      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{name: 'Welcome'}],
        }),
      );
    } finally {
      setIsLoading(false);
    }
  }, [navigation, setUser]);

  const logout = async () => {
    await AsyncStorage.removeItem('access_token');
    setIsAuthenticated(false);
    setUser(null);
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{name: 'Login'}],
      }),
    );
  };

  useEffect(() => {
    verifyToken();
  }, [verifyToken]);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isLoading,
        verifyToken,
        logout,
      }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
