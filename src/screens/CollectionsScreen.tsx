import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  ToastAndroid,
  Platform,
  Image,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {useUser} from '../context/UserContext';
import apiService from '../services/api';
import {API_KEY} from '../../key';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../navigation/AppNavigator';

type CollectionsScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'CollectionSpot'
>;

interface Collection {
  collection_id: string;
  name: string;
  created_at: string;
  updated_at: string;
  spot_count: number;
  first_spot_google_id: string | null;
}

const CreateCollectionModal = ({
  visible,
  onClose,
  onSuccess,
}: {
  visible: boolean;
  onClose: () => void;
  onSuccess: (collection: Collection) => void;
}) => {
  const {user} = useUser();
  const [name, setName] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async () => {
    if (!user || !name.trim()) {
      return;
    }

    setIsCreating(true);
    try {
      const response = await apiService.createCollection(user.id, name.trim());
      onSuccess(response.data);
      setName('');
      onClose();
    } catch (error) {
      console.error('Error creating collection:', error);
      Alert.alert('Error', 'Failed to create collection');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}>
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={onClose}>
        <View
          style={styles.modalContent}
          onStartShouldSetResponder={() => true}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Create Collection</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.input}
            placeholder="Collection name"
            value={name}
            onChangeText={setName}
            autoFocus={true}
            maxLength={50}
          />
          <TouchableOpacity
            style={[
              styles.createButton,
              (!name.trim() || isCreating) && styles.createButtonDisabled,
            ]}
            onPress={handleCreate}
            disabled={!name.trim() || isCreating}>
            <Text style={styles.createButtonText}>
              {isCreating ? 'Creating...' : 'Create'}
            </Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const EditCollectionModal = ({
  visible,
  onClose,
  onSuccess,
  collection,
}: {
  visible: boolean;
  onClose: () => void;
  onSuccess: (updatedCollection: Collection) => void;
  collection: Collection;
}) => {
  const [name, setName] = useState(collection.name);
  const [isUpdating, setIsUpdating] = useState(false);

  const handleUpdate = async () => {
    if (!name.trim()) {
      return;
    }

    setIsUpdating(true);
    try {
      await apiService.updateCollection(collection.collection_id, name.trim());
      onSuccess({
        ...collection,
        name: name.trim(),
      });
      onClose();
      showToast('Collection updated successfully');
    } catch (error) {
      console.error('Error updating collection:', error);
      Alert.alert('Error', 'Failed to update collection');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}>
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={onClose}>
        <View
          style={styles.modalContent}
          onStartShouldSetResponder={() => true}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Edit Collection Name</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.input}
            placeholder="Collection name"
            value={name}
            onChangeText={setName}
            autoFocus={true}
            maxLength={50}
          />
          <TouchableOpacity
            style={[
              styles.createButton,
              (!name.trim() || isUpdating) && styles.createButtonDisabled,
            ]}
            onPress={handleUpdate}
            disabled={!name.trim() || isUpdating}>
            <Text style={styles.createButtonText}>
              {isUpdating ? 'Saving...' : 'Save'}
            </Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const showToast = (message: string) => {
  if (Platform.OS === 'android') {
    ToastAndroid.show(message, ToastAndroid.SHORT);
  } else {
    Alert.alert('Success', message);
  }
};

const DeleteConfirmationModal = ({
  visible,
  onClose,
  onConfirm,
  collectionName,
  spotCount,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  collectionName: string;
  spotCount: number;
}) => {
  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}>
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={onClose}>
        <View
          style={styles.modalContent}
          onStartShouldSetResponder={() => true}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Delete Collection</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>
          <View style={styles.deleteConfirmTextContainer}>
            <Text style={styles.deleteConfirmText}>
              Are you sure you want to delete "{collectionName}"?
            </Text>
            <Text style={styles.deleteConfirmText}>
              This collection contains{' '}
              <Text style={styles.spotCountHighlight}>
                {spotCount} {spotCount === 1 ? 'spot' : 'spots'}
              </Text>
              .
            </Text>
            <Text style={styles.deleteConfirmText}>
              This action cannot be undone.
            </Text>
          </View>
          <View style={styles.deleteButtonsRow}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.deleteButton} onPress={onConfirm}>
              <Text style={styles.deleteButtonText}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const roundToSeconds = (dateString: string) => {
  return new Date(dateString).setMilliseconds(0);
};

const CollectionCard = ({
  item,
  onDelete,
  onEdit,
}: {
  item: Collection;
  onDelete: () => void;
  onEdit: () => void;
}) => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const navigation = useNavigation<CollectionsScreenNavigationProp>();

  useEffect(() => {
    const fetchSpotImage = async () => {
      if (!item.first_spot_google_id) {
        return;
      }

      try {
        const endpoint = `https://places.googleapis.com/v1/places/${item.first_spot_google_id}?key=${API_KEY}`;
        const response = await fetch(endpoint, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-FieldMask': 'photos',
            'X-Goog-Api-Key': API_KEY,
          },
        });
        const data = await response.json();

        if (data.photos && data.photos.length > 0) {
          const photoName = data.photos[0].name;
          setImageUrl(
            `https://places.googleapis.com/v1/${photoName}/media?maxHeightPx=400&maxWidthPx=400&key=${API_KEY}`,
          );
        }
      } catch (error) {
        console.error('Error fetching spot image:', error);
      }
    };

    fetchSpotImage();
  }, [item.first_spot_google_id]);

  const handlePress = () => {
    navigation.navigate('CollectionSpot', {
      collectionId: item.collection_id,
      collectionName: item.name,
    });
  };

  const cardHeader = (
    <View style={styles.cardHeader}>
      <Text style={styles.collectionName}>{item.name}</Text>
      <View style={styles.cardActions}>
        <TouchableOpacity style={styles.editIcon} onPress={onEdit}>
          <Ionicons name="pencil" size={20} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.deleteIcon} onPress={onDelete}>
          <Ionicons name="trash-outline" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <TouchableOpacity style={styles.collectionCard} onPress={handlePress}>
      {imageUrl ? (
        <Image
          source={{uri: imageUrl}}
          style={styles.cardBackground}
          resizeMode="cover"
        />
      ) : (
        <LinearGradient
          colors={['#FFC38C', '#FF9B7B']}
          style={styles.cardBackground}
        />
      )}
      <LinearGradient
        colors={['rgba(0,0,0,0.6)', 'rgba(0,0,0,0.3)']}
        style={styles.cardOverlay}>
        <View style={styles.cardContent}>
          {cardHeader}
          <View style={styles.cardFooter}>
            <Text style={styles.dateText}>
              {roundToSeconds(item.created_at) ===
              roundToSeconds(item.updated_at)
                ? `Created ${formatDate(item.created_at)}`
                : `Last modified ${formatDate(item.updated_at)}`}
            </Text>
            <View style={styles.spotCountContainer}>
              <Ionicons name="location" size={14} color="#fff" />
              <Text style={styles.spotCountText}>
                {item.spot_count} {item.spot_count === 1 ? 'spot' : 'spots'}
              </Text>
            </View>
          </View>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
};

const CollectionsScreen = () => {
  const {user} = useUser();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedCollection, setSelectedCollection] =
    useState<Collection | null>(null);
  const [showSortModal, setShowSortModal] = useState(false);
  const [sortBy, setSortBy] = useState<'updated' | 'spots'>('updated');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [showEditModal, setShowEditModal] = useState(false);

  const sortCollections = useCallback(
    (collectionsToSort: Collection[]) => {
      const sorted = [...collectionsToSort];
      switch (sortBy) {
        case 'spots':
          sorted.sort((a, b) => {
            const diff = a.spot_count - b.spot_count;
            return sortDirection === 'asc' ? diff : -diff;
          });
          break;
        case 'updated':
          sorted.sort((a, b) => {
            const timeA = new Date(a.updated_at).getTime();
            const timeB = new Date(b.updated_at).getTime();
            const diff = timeA - timeB;
            return sortDirection === 'asc' ? diff : -diff;
          });
          break;
      }
      return sorted;
    },
    [sortBy, sortDirection],
  );

  const fetchCollections = useCallback(async () => {
    if (!user) {
      console.log('No user found, skipping fetch');
      setLoading(false);
      return;
    }

    try {
      console.log('Fetching collections for user:', user.id);
      const response = await apiService.getUserCollections(user.id);
      console.log('Collections response:', response.data);
      setCollections(sortCollections(response.data));
    } catch (error) {
      console.error('Error fetching collections:', error);
      Alert.alert('Error', 'Failed to load collections');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, sortCollections]);

  useEffect(() => {
    fetchCollections();
  }, [fetchCollections]);

  useEffect(() => {
    setCollections(prev => sortCollections(prev));
  }, [sortBy, sortDirection, sortCollections]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchCollections();
  }, [fetchCollections]);

  const handleCreateSuccess = (newCollection: Collection) => {
    setCollections(prev => [...prev, newCollection]);
    showToast('Collection created successfully');
  };

  const handleDelete = async (collection: Collection) => {
    setSelectedCollection(collection);
    setShowDeleteModal(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedCollection) {
      return;
    }

    try {
      await apiService.deleteCollection(selectedCollection.collection_id);
      setCollections(prev =>
        prev.filter(c => c.collection_id !== selectedCollection.collection_id),
      );
      showToast('Collection deleted successfully');
    } catch (error) {
      console.error('Error deleting collection:', error);
      Alert.alert('Error', 'Failed to delete collection');
    } finally {
      setShowDeleteModal(false);
      setSelectedCollection(null);
    }
  };

  const handleEdit = (collection: Collection) => {
    setSelectedCollection(collection);
    setShowEditModal(true);
  };

  const handleEditSuccess = (updatedCollection: Collection) => {
    setCollections(prev =>
      prev.map(c =>
        c.collection_id === updatedCollection.collection_id
          ? updatedCollection
          : c,
      ),
    );
  };

  const handleSortOptionPress = (option: 'updated' | 'spots') => {
    if (option === sortBy) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(option);
      setSortDirection('desc');
    }
    setShowSortModal(false);
  };

  const renderItem = ({item}: {item: Collection}) => (
    <CollectionCard
      item={item}
      onDelete={() => handleDelete(item)}
      onEdit={() => handleEdit(item)}
    />
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF6B00" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#FFC38C', '#FF9B7B']}
        style={styles.contentBackground}>
        <View style={styles.header}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Your Collections</Text>
            <Text style={styles.collectionCount}>({collections.length})</Text>
          </View>
          <View style={styles.headerButtons}>
            <TouchableOpacity
              style={styles.sortButton}
              onPress={() => setShowSortModal(true)}>
              <Ionicons name="swap-vertical" size={24} color="#666" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => setShowCreateModal(true)}>
              <Ionicons name="add" size={24} color="#FF9700" />
            </TouchableOpacity>
          </View>
        </View>

        {collections.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>No collections yet</Text>
            <Text style={styles.emptyStateSubtext}>
              Create your first collection to start saving spots
            </Text>
            <TouchableOpacity
              style={styles.createFirstButton}
              onPress={() => setShowCreateModal(true)}>
              <Text style={styles.createFirstButtonText}>
                Create Collection
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={collections}
            renderItem={renderItem}
            keyExtractor={item => item.collection_id}
            contentContainerStyle={styles.listContainer}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          />
        )}

        <CreateCollectionModal
          visible={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onSuccess={handleCreateSuccess}
        />

        {selectedCollection && (
          <EditCollectionModal
            visible={showEditModal}
            onClose={() => {
              setShowEditModal(false);
              setSelectedCollection(null);
            }}
            onSuccess={handleEditSuccess}
            collection={selectedCollection}
          />
        )}

        <DeleteConfirmationModal
          visible={showDeleteModal}
          onClose={() => {
            setShowDeleteModal(false);
            setSelectedCollection(null);
          }}
          onConfirm={handleDeleteConfirm}
          collectionName={selectedCollection?.name || ''}
          spotCount={selectedCollection?.spot_count || 0}
        />

        <Modal
          visible={showSortModal}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setShowSortModal(false)}>
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setShowSortModal(false)}>
            <View style={styles.sortModalContent}>
              <TouchableOpacity
                style={styles.sortOption}
                onPress={() => handleSortOptionPress('updated')}>
                <Ionicons name="time" size={20} color="#333" />
                <Text style={styles.sortOptionText}>Last Modified</Text>
                {sortBy === 'updated' && (
                  <Ionicons
                    name={sortDirection === 'asc' ? 'arrow-up' : 'arrow-down'}
                    size={16}
                    color="#FF9700"
                  />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sortOption}
                onPress={() => handleSortOptionPress('spots')}>
                <Ionicons name="location" size={20} color="#333" />
                <Text style={styles.sortOptionText}>Number of Spots</Text>
                {sortBy === 'spots' && (
                  <Ionicons
                    name={sortDirection === 'asc' ? 'arrow-up' : 'arrow-down'}
                    size={16}
                    color="#FF9700"
                  />
                )}
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  contentBackground: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  collectionCount: {
    fontSize: 18,
    color: '#666',
    marginLeft: 8,
  },
  addButton: {
    padding: 8,
  },
  listContainer: {
    padding: 16,
  },
  collectionCard: {
    height: 160,
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardBackground: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  cardOverlay: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  cardContent: {
    flex: 1,
    padding: 16,
    justifyContent: 'space-between',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  collectionName: {
    fontSize: 20,
    fontWeight: '600',
    color: '#fff',
    flex: 1,
    marginRight: 8,
  },
  dateText: {
    fontSize: 14,
    color: '#fff',
  },
  spotCountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  spotCountText: {
    fontSize: 14,
    color: '#fff',
    marginLeft: 4,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyStateText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  emptyStateSubtext: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
  },
  createFirstButton: {
    backgroundColor: '#FF9700',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  createFirstButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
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
    padding: 16,
    width: '90%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    marginBottom: 16,
  },
  createButton: {
    backgroundColor: '#FF9700',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  createButtonDisabled: {
    backgroundColor: '#FFB74D',
  },
  createButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  deleteIcon: {
    padding: 8,
  },
  deleteConfirmTextContainer: {
    marginBottom: 24,
  },
  deleteConfirmText: {
    fontSize: 16,
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  spotCountHighlight: {
    color: '#FF6B00',
    fontWeight: 'bold',
  },
  deleteButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  cancelButtonText: {
    color: '#333',
    fontSize: 16,
    fontWeight: 'bold',
  },
  deleteButton: {
    flex: 1,
    backgroundColor: '#DC3545',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sortButton: {
    padding: 8,
  },
  sortModalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    width: '80%',
    maxWidth: 300,
  },
  sortOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  sortOptionText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: '#333',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 0,
  },
  editIcon: {
    padding: 8,
    marginRight: 4,
  },
});

export default CollectionsScreen;
