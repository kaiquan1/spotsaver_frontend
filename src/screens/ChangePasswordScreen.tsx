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
  ToastAndroid,
} from 'react-native';
import CustomButton from '../components/CustomButton';
import {useUser} from '../context/UserContext';
import {useAuth} from '../context/AuthContext';
import apiService from '../services/api';
import Icon from 'react-native-vector-icons/MaterialIcons';

interface ChangePasswordScreenProps {}

interface PasswordForm {
  old_password: string;
  new_password: string;
  confirm_password: string;
}

const ChangePasswordScreen: React.FC<ChangePasswordScreenProps> = () => {
  const {user} = useUser();
  const {logout} = useAuth();
  const [formData, setFormData] = useState<PasswordForm>({
    old_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [loading, setLoading] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleInputChange = (field: keyof PasswordForm, value: string) => {
    setFormData(prev => ({...prev, [field]: value}));
  };

  const handleSave = () => {
    // Basic validation
    if (
      !formData.old_password ||
      !formData.new_password ||
      !formData.confirm_password
    ) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (formData.new_password.length < 8) {
      Alert.alert('Error', 'New password must be at least 8 characters long');
      return;
    }

    if (formData.new_password !== formData.confirm_password) {
      Alert.alert('Error', 'New passwords do not match');
      return;
    }

    setShowConfirmModal(true);
  };

  const handleConfirmSave = async () => {
    if (!user) return;

    setLoading(true);
    try {
      await apiService.updatePassword(user.id, {
        old_password: formData.old_password,
        new_password: formData.new_password,
      });

      ToastAndroid.showWithGravity(
        'Password changed successfully.',
        ToastAndroid.LONG,
        ToastAndroid.CENTER,
      );

      // Logout and navigate to login screen
      await logout();
    } catch (error: any) {
      let errorMessage = 'Failed to update password';

      if (!error.response) {
        errorMessage = 'Network error - please check if the server is running';
      } else if (error.response.status === 400) {
        errorMessage = 'Current password is incorrect';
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
        <Text style={styles.label}>Current Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={[styles.input, styles.passwordInput]}
            value={formData.old_password}
            onChangeText={value => handleInputChange('old_password', value)}
            placeholder="Enter current password"
            secureTextEntry={!showOldPassword}
          />
          <TouchableOpacity
            style={styles.eyeIcon}
            onPress={() => setShowOldPassword(!showOldPassword)}>
            <Icon
              name={showOldPassword ? 'visibility' : 'visibility-off'}
              size={24}
              color="#666"
            />
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>New Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={[styles.input, styles.passwordInput]}
            value={formData.new_password}
            onChangeText={value => handleInputChange('new_password', value)}
            placeholder="Enter new password"
            secureTextEntry={!showNewPassword}
          />
          <TouchableOpacity
            style={styles.eyeIcon}
            onPress={() => setShowNewPassword(!showNewPassword)}>
            <Icon
              name={showNewPassword ? 'visibility' : 'visibility-off'}
              size={24}
              color="#666"
            />
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Confirm New Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={[styles.input, styles.passwordInput]}
            value={formData.confirm_password}
            onChangeText={value => handleInputChange('confirm_password', value)}
            placeholder="Confirm new password"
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
            <Text style={styles.modalTitle}>Confirm Password Change</Text>
            <Text style={styles.modalText}>
              Are you sure you want to change your password? You will need to
              login again after the change.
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

export default ChangePasswordScreen;
