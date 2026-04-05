import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  Alert,
  Modal,
  TouchableOpacity,
  Platform,
  ToastAndroid,
} from 'react-native';
import {Picker} from '@react-native-picker/picker';
import CustomButton from '../components/CustomButton';
import {useUser} from '../context/UserContext';
import apiService from '../services/api';

interface EditProfileForm {
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  gender: string;
}

interface EditProfileFormErrors {
  username?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  gender?: string;
}

const EditProfileScreen = () => {
  const {user, setUser} = useUser();
  const [formData, setFormData] = useState<EditProfileForm>({
    username: user?.username || '',
    email: user?.email || '',
    first_name: user?.firstName || '',
    last_name: user?.lastName || '',
    gender: user?.gender || '',
  });
  const [loading, setLoading] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [errors, setErrors] = useState<EditProfileFormErrors>({});

  const handleInputChange = (field: keyof EditProfileForm, value: string) => {
    setFormData(prev => ({...prev, [field]: value}));
    // Clear the error for the field being changed
    if (errors[field]) {
      setErrors(prev => ({...prev, [field]: undefined}));
    }
  };

  const validateForm = (): EditProfileFormErrors => {
    const newErrors: EditProfileFormErrors = {};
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
    return newErrors;
  };

  const handleSave = async () => {
    if (!user) return;

    // Validation using validateForm
    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setShowConfirmModal(true);
  };

  const handleConfirmSave = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const response = await apiService.updateUser(user.id, {
        username: formData.username,
        email: formData.email,
        first_name: formData.first_name,
        last_name: formData.last_name,
        gender: formData.gender,
      });

      // Update user context with new data
      const userData = {
        id: response.data.user_id,
        username: response.data.username,
        firstName: response.data.first_name,
        lastName: response.data.last_name,
        email: response.data.email,
        gender: response.data.gender,
      };
      setUser(userData);

      ToastAndroid.show('Profile updated successfully', ToastAndroid.SHORT);
    } catch (error: any) {
      let errorMessage = 'Failed to update profile';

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
      setShowConfirmModal(false);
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
            <Picker.Item label="Male" value="male" />
            <Picker.Item label="Female" value="female" />
            <Picker.Item label="Others" value="others" />
          </Picker>
        </View>
        {errors.gender && <Text style={styles.errorText}>{errors.gender}</Text>}

        <CustomButton
          title={loading ? 'Saving...' : 'Save Changes'}
          onPress={handleSave}
          style={styles.saveButton}
          textStyle={styles.saveButtonText}
        />
      </View>

      <Modal
        visible={showConfirmModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowConfirmModal(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowConfirmModal(false)}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Confirm Changes</Text>
            <Text style={styles.modalText}>
              Are you sure you want to save these changes to your profile?
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowConfirmModal(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={handleConfirmSave}>
                <Text style={styles.confirmButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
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
  },
  saveButton: {
    backgroundColor: '#FF9700',
    marginTop: 10,
  },
  saveButtonText: {
    color: '#fff',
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
    padding: 20,
    width: '90%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  modalText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 24,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  confirmButton: {
    backgroundColor: '#FF9700',
  },
  cancelButtonText: {
    color: '#333',
    fontSize: 16,
    fontWeight: 'bold',
  },
  confirmButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default EditProfileScreen;
