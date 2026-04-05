// src/screens/LoginScreen.tsx
import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  Alert,
  TouchableOpacity,
} from 'react-native';
import CustomButton from '../../components/CustomButton';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/AppNavigator';
import apiService from '../../services/api';
import {useUser} from '../../context/UserContext';
import {useAuth} from '../../context/AuthContext';
import Icon from 'react-native-vector-icons/MaterialIcons';

type LoginScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'Login'
>;

interface LoginScreenProps {
  navigation: LoginScreenNavigationProp;
}

interface LoginForm {
  username: string;
  password: string;
}

const LoginScreen: React.FC<LoginScreenProps> = ({navigation}) => {
  const {setUser} = useUser();
  const {verifyToken} = useAuth();
  const [formData, setFormData] = useState<LoginForm>({
    username: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleInputChange = (field: keyof LoginForm, value: string) => {
    setFormData(prev => ({...prev, [field]: value}));
  };

  const handleLogin = async () => {
    if (!formData.username || !formData.password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const response = await apiService.login(
        formData.username,
        formData.password,
      );

      // Set user context with the response data
      setUser({
        id: response.data.user.user_id,
        username: response.data.user.username,
        firstName: response.data.user.first_name,
        lastName: response.data.user.last_name,
        email: response.data.user.email,
        gender: response.data.user.gender,
      });

      // Verify token and navigate
      await verifyToken();
    } catch (error: any) {
      let errorMessage = 'Failed to login';

      if (!error.response) {
        errorMessage = 'Network error - please check if the server is running';
      } else if (error.response.status === 401) {
        errorMessage = 'Invalid username or password';
      } else {
        errorMessage = error.response.data.detail || 'Server error occurred';
      }

      Alert.alert('Error', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.form}>
        <Text style={styles.label}>Username</Text>
        <TextInput
          style={styles.input}
          value={formData.username}
          onChangeText={value => handleInputChange('username', value)}
          placeholder="Enter username"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={[styles.input, styles.passwordInput]}
            value={formData.password}
            onChangeText={value => handleInputChange('password', value)}
            placeholder="Enter password"
            secureTextEntry={!showPassword}
          />
          <TouchableOpacity
            style={styles.eyeIcon}
            onPress={() => setShowPassword(!showPassword)}>
            <Icon
              name={showPassword ? 'visibility' : 'visibility-off'}
              size={24}
              color="#666"
            />
          </TouchableOpacity>
        </View>

        <CustomButton
          title={loading ? 'Logging in...' : 'Login'}
          onPress={handleLogin}
          style={styles.loginButton}
          textStyle={styles.loginButtonText}
        />

        <CustomButton
          title="Don't have an account? Sign Up"
          onPress={() => navigation.navigate('SignUp')}
          style={styles.signUpButton}
          textStyle={styles.signUpButtonText}
        />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  form: {
    padding: 20,
  },
  label: {
    fontSize: 16,
    marginBottom: 8,
    color: '#333',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    fontSize: 16,
  },
  loginButton: {
    backgroundColor: '#FF9700',
    marginTop: 10,
  },
  loginButtonText: {
    color: '#fff',
  },
  signUpButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#FF9700',
    marginTop: 10,
  },
  signUpButtonText: {
    color: '#FF9700',
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  passwordInput: {
    flex: 1,
    marginBottom: 0,
  },
  eyeIcon: {
    position: 'absolute',
    right: 12,
    padding: 4,
  },
});

export default LoginScreen;
