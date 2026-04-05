import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {Picker} from '@react-native-picker/picker';
import {OUTSCRAPER_API_KEY} from '../../key';
import {useRoute} from '@react-navigation/native';

interface PopularTime {
  hour: number;
  percentage: number;
  title: string;
  time: string;
}

interface DayData {
  day: number;
  day_text: string;
  popular_times: PopularTime[];
}

interface PopularTimesData {
  data: DayData[];
}

interface RouteParams {
  place_id?: string;
}

const PopularTimesScreen = () => {
  const route = useRoute();
  const {place_id} = route.params as RouteParams;
  const currentDay = new Date().getDay() || 7; // Get current day (0-6, Sunday is 0 or 7)
  const [selectedDay, setSelectedDay] = useState<number>(currentDay);
  const [selectedHourData, setSelectedHourData] = useState<PopularTime | null>(
    null,
  );
  const [isClosed, setIsClosed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [popularTimesData, setPopularTimesData] =
    useState<PopularTimesData | null>(null);

  const fetchPopularTimes = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(
        `https://api.outscraper.cloud/maps/search-v3?query=${place_id}&limit=10&async=false`,
        {
          headers: {
            'X-API-KEY': OUTSCRAPER_API_KEY,
          },
        },
      );

      if (!response.ok) {
        throw new Error('Failed to fetch popular times data');
      }

      const data = await response.json();
      if (data.status === 'Success' && data.data?.[0]?.[0]?.popular_times) {
        setPopularTimesData({
          data: data.data[0][0].popular_times.filter(
            (day: any) => typeof day === 'object' && 'day' in day,
          ),
        });
      } else {
        throw new Error('Invalid data format');
      }
    } catch (err) {
      console.error('Error fetching popular times:', err);
      setError('Failed to load popular times data');
    } finally {
      setLoading(false);
    }
  }, [place_id]);

  useEffect(() => {
    if (place_id) {
      fetchPopularTimes();
    }
  }, [place_id, fetchPopularTimes]);

  const getCurrentDayData = useCallback(() => {
    if (!popularTimesData?.data) return {popular_times: []};
    return (
      popularTimesData.data.find(day => day.day === selectedDay) ||
      popularTimesData.data[0]
    );
  }, [selectedDay, popularTimesData]);

  const handleHourPress = (hourData: PopularTime) => {
    setSelectedHourData(
      selectedHourData?.hour === hourData.hour ? null : hourData,
    );
    setIsClosed(false);
  };

  const formatHour = (hour: number): string => {
    if (hour === 0) return '12 AM';
    if (hour < 12) return `${hour} AM`;
    if (hour === 12) return '12 PM';
    return `${hour - 12} PM`;
  };

  const getBusynessColor = (percentage: number): string => {
    if (percentage < 30) return '#4CAF50'; // Not busy
    if (percentage < 70) return '#FFC107'; // Moderately busy
    return '#F44336'; // Very busy
  };

  const getWaitTimeText = (percentage: number): string => {
    if (percentage === 0) return 'Currently Closed';
    if (percentage < 30) return 'No wait time';
    if (percentage < 50) return 'Up to 15 minutes of wait time';
    if (percentage < 70) return 'Up to 30 minutes of wait time';
    if (percentage < 90) return 'Up to 45 minutes of wait time';
    return 'Up to 1 hour of wait time';
  };

  // Set initial selected hour to current hour
  useEffect(() => {
    if (!selectedHourData && popularTimesData) {
      const currentHour = new Date().getHours();
      const currentDayData = getCurrentDayData();
      const currentHourData = currentDayData.popular_times.find(
        time => time.hour === currentHour,
      );

      if (currentHourData) {
        setSelectedHourData(currentHourData);
        setIsClosed(false);
      } else {
        setIsClosed(true);
      }
    }
  }, [selectedDay, getCurrentDayData, selectedHourData, popularTimesData]);

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#FF6B00" style={styles.loader} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  if (!popularTimesData) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>No popular times data available</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Picker
          selectedValue={selectedDay}
          onValueChange={value => setSelectedDay(value)}
          style={styles.picker}
          dropdownIconColor="#666">
          {popularTimesData.data
            .filter(day => typeof day.day === 'number')
            .map(day => (
              <Picker.Item
                key={day.day}
                label={day.day_text}
                value={day.day}
                style={styles.pickerItem}
              />
            ))}
        </Picker>
      </View>

      <View style={styles.content}>
        <View style={styles.chartContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={true}
            contentContainerStyle={styles.chartContent}>
            {getCurrentDayData()
              .popular_times.filter(hourData => hourData.percentage > 0)
              .map(hourData => (
                <TouchableOpacity
                  key={hourData.hour}
                  style={[
                    styles.barContainer,
                    selectedHourData?.hour === hourData.hour &&
                      styles.selectedBarContainer,
                  ]}
                  onPress={() => handleHourPress(hourData)}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: `${Math.min(hourData.percentage * 0.9, 95)}%`,
                        backgroundColor: getBusynessColor(hourData.percentage),
                      },
                    ]}
                  />
                  <Text style={styles.hourLabel}>
                    {formatHour(hourData.hour)}
                  </Text>
                  <Text style={styles.percentageLabel}>
                    {hourData.percentage}%
                  </Text>
                </TouchableOpacity>
              ))}
          </ScrollView>
        </View>

        <View style={styles.detailsContainer}>
          <Text style={styles.detailsTitle}>
            {selectedHourData
              ? formatHour(selectedHourData.hour)
              : formatHour(new Date().getHours())}
          </Text>
          {isClosed ? (
            <Text style={styles.closedText}>Currently Closed</Text>
          ) : selectedHourData ? (
            <>
              <Text style={styles.detailsSubtitle}>
                {selectedHourData.title}
              </Text>
              <Text style={styles.detailsPercentage}>
                {getWaitTimeText(selectedHourData.percentage)}
              </Text>
            </>
          ) : null}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  picker: {
    width: '100%',
    height: 50,
    backgroundColor: '#fff',
    paddingHorizontal: 16,
  },
  pickerItem: {
    fontSize: 16,
    color: '#333',
    paddingHorizontal: 16,
  },
  content: {
    flex: 1,
    // flexDirection: 'column',
    justifyContent: 'flex-end',
  },
  chartContainer: {
    flex: 1,
    padding: 16,
    paddingTop: 24,
    paddingBottom: 10,
  },
  chartContent: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingRight: 16,
  },
  barContainer: {
    width: 40,
    marginRight: 12,
    alignItems: 'center',
    paddingBottom: 8,
  },
  selectedBarContainer: {
    backgroundColor: '#ffdaad',
    borderRadius: 8,
    paddingTop: 6,
    paddingBottom: 4,
    paddingLeft: 4,
    paddingRight: 4,
  },
  bar: {
    width: '100%',
    borderRadius: 4,
    marginBottom: 8,
  },
  hourLabel: {
    fontSize: 11,
    color: '#666',
    textAlign: 'center',
  },
  percentageLabel: {
    fontSize: 11,
    color: '#666',
    textAlign: 'center',
    marginTop: 4,
  },
  detailsContainer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    backgroundColor: '#FFF1E0',
    // justifyContent: 'flex-end',
    // position: 'absolute',
    // bottom: 0,
    // left: 0,
    // right: 0,
  },
  detailsTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  detailsSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
  },
  detailsPercentage: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FF6B00',
  },
  closedText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#F44336',
    textAlign: 'center',
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    flex: 1,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: '#F44336',
    fontSize: 16,
  },
});

export default PopularTimesScreen;
