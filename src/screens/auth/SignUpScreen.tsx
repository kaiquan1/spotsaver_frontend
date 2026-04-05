// src/screens/SignUpScreen.tsx
import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  Alert,
  Platform,
  TouchableOpacity,
} from 'react-native';
import {Picker} from '@react-native-picker/picker';
import CustomButton from '../../components/CustomButton';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/AppNavigator';
import apiService from '../../services/api';
import Icon from 'react-native-vector-icons/MaterialIcons';

type SignUpScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'SignUp'
>;

interface SignUpScreenProps {
  navigation: SignUpScreenNavigationProp;
}

interface SignUpForm {
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  gender: string;
  password: string;
  confirm_password: string;
}

interface SignUpFormErrors {
  username?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  gender?: string;
  password?: string;
  confirm_password?: string;
}

const SignUpScreen: React.FC<SignUpScreenProps> = ({navigation}) => {
  const [formData, setFormData] = useState<SignUpForm>({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    gender: '',
    password: '',
    confirm_password: '',
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<SignUpFormErrors>({});

  const handleInputChange = (field: keyof SignUpForm, value: string) => {
    setFormData(prev => ({...prev, [field]: value}));
    // Clear the error for the field being changed
    if (errors[field]) {
      setErrors(prev => ({...prev, [field]: undefined}));
    }
  };

  const validateForm = (): SignUpFormErrors => {
    const newErrors: SignUpFormErrors = {};
    if (!formData.username) newErrors.username = 'Username is required';
    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Invalid email format. Expected format: user@example.com';
    }
    if (!formData.first_name) newErrors.first_name = 'First name is required';
    else if (!/^[a-zA-Z\s]+$/.test(formData.first_name)) {
      newErrors.first_name = 'First name must contain only letters and spaces';
    }
    if (!formData.last_name) newErrors.last_name = 'Last name is required';
    else if (!/^[a-zA-Z\s]+$/.test(formData.last_name)) {
      newErrors.last_name = 'Last name must contain only letters and spaces';
    }
    if (!formData.gender) newErrors.gender = 'Gender is required';
    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters long';
    }
    if (!formData.confirm_password) {
      newErrors.confirm_password = 'Confirm password is required';
    } else if (formData.password !== formData.confirm_password) {
      newErrors.confirm_password = 'Passwords do not match';
    }
    return newErrors;
  };

  const handleSignUp = async () => {
    // Basic validation
    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setLoading(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const {confirm_password, ...userData} = formData;
      await apiService.createUser({
        ...userData,
        gender: userData.gender.toLowerCase(),
      });
      Alert.alert('Success', 'Account created successfully', [
        {
          text: 'OK',
          onPress: () => navigation.navigate('Login'),
        },
      ]);
    } catch (error: any) {
      let errorMessage = 'Failed to create account';

      if (!error.response) {
        errorMessage = 'Network error - please check if the server is running';
      } else if (error.response.status === 400) {
        errorMessage = error.response.data.detail || 'Invalid input data';
      } else if (error.response.status === 409) {
        errorMessage = error.response.data.detail || 'Username or email already exists';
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
          maxLength={30}
        />
        {errors.username && <Text style={styles.errorText}>{errors.username}</Text>}

        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          value={formData.email}
          onChangeText={value => handleInputChange('email', value)}
          placeholder="Enter email"
          keyboardType="email-address"
          autoCapitalize="none"
          maxLength={100}
        />
        {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}

        <Text style={styles.label}>First Name</Text>
        <TextInput
          style={styles.input}
          value={formData.first_name}
          onChangeText={value => handleInputChange('first_name', value)}
          placeholder="Enter first name"
          maxLength={50}
        />
        {errors.first_name && <Text style={styles.errorText}>{errors.first_name}</Text>}

        <Text style={styles.label}>Last Name</Text>
        <TextInput
          style={styles.input}
          value={formData.last_name}
          onChangeText={value => handleInputChange('last_name', value)}
          placeholder="Enter last name"
          maxLength={50}
        />
        {errors.last_name && <Text style={styles.errorText}>{errors.last_name}</Text>}

        <Text style={styles.label}>Gender</Text>
        <View style={styles.pickerContainer}>
          <Picker
            selectedValue={formData.gender}
            onValueChange={value => handleInputChange('gender', value)}
            style={styles.picker}
            mode={Platform.OS === 'ios' ? 'dialog' : 'dropdown'}>
            <Picker.Item label="Select gender" value="" />
            <Picker.Item label="Male" value="Male" />
            <Picker.Item label="Female" value="Female" />
            <Picker.Item label="Others" value="Others" />
          </Picker>
        </View>
        {errors.gender && <Text style={styles.errorText}>{errors.gender}</Text>}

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
        {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}

        <Text style={styles.label}>Confirm Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={[styles.input, styles.passwordInput]}
            value={formData.confirm_password}
            onChangeText={value => handleInputChange('confirm_password', value)}
            placeholder="Confirm password"
            secureTextEntry={!showConfirmPassword}
          />
          <TouchableOpacity
            style={styles.eyeIcon}
            onPress={() => setShowConfirmPassword(!showConfirmPassword)}>
            <Icon
              name={showConfirmPassword ? 'visibility' : 'visibility-off'}
              size={24}
              color="#666"
            />
          </TouchableOpacity>
        </View>
        {errors.confirm_password && <Text style={styles.errorText}>{errors.confirm_password}</Text>}

        <CustomButton
          title={loading ? 'Creating Account...' : 'Sign Up'}
          onPress={handleSignUp}
          style={styles.signUpButton}
          textStyle={styles.signUpButtonText}
        />

        <CustomButton
          title="Already have an account? Login"
          onPress={() => navigation.navigate('Login')}
          style={styles.loginButton}
          textStyle={styles.loginButtonText}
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
  errorText: {
    color: 'red',
    fontSize: 14,
    marginTop: -12,
    marginBottom: 10,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    marginBottom: 16,
    backgroundColor: '#fff',
  },
  picker: {
    height: 50,
    marginBottom: 16,
  },
  signUpButton: {
    backgroundColor: '#FF9700',
    marginTop: 10,
  },
  signUpButtonText: {
    color: '#fff',
  },
  loginButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#FF9700',
    marginTop: 10,
  },
  loginButtonText: {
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

export default SignUpScreen;
