// =========================================
// 1. Environment Polyfill (Only for Console-less Environments)
// =========================================
if (typeof console === 'undefined') {
  (globalThis as any).console = {
    log: () => {},
    info: () => {},
    warn: () => {},
    error: () => {},
    debug: () => {},
  };
}

// =========================================
// 2. Imports
// =========================================
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PushNotification from 'react-native-push-notification';
import styles from './components/styles';

// =========================================
// 3. Type Definitions & Constants
// =========================================
type Task = {
  text: string;
  done: boolean;
  date: string;
  dueDate: string;
};

const STORAGE_KEY = 'TASKS';

// =========================================
// 4. Main Component
// =========================================
const MyApp = () => {
  // ------------------------
  // State Management
  // ------------------------
  const [tasks, setTasks] = useState<Task[]>([]);
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [newTaskText, setNewTaskText] = useState('');
  const scrollViewRef = useRef<ScrollView>(null);

  // =========================================
  // 5. Data Initialization
  // =========================================
  useEffect(() => {
    const loadTasks = async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          setTasks(JSON.parse(stored) as Task[]);
        }
      } catch (e) {
        console.error('Failed to load tasks:', e);
      }
    };
    loadTasks();
  }, []);

  // Optional Auto-refresh (every 10s)
  useEffect(() => {
    const interval = setInterval(() => {
      setTasks([...tasks]);
    }, 10000);

    return () => clearInterval(interval);
  }, [tasks]);

  // =========================================
  // 6. Utility Functions
  // =========================================

  // Save tasks to storage
  const saveTasks = async (taskList: Task[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(taskList));
    } catch (e) {
      console.error('Failed to save tasks:', e);
    }
  };

  // Format date for display
  const formatDate = (dateString: string) => {
    if (!dateString) return 'No due date';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Check if task is overdue
  const isOverdue = (dueDate: string): boolean => {
    if (!dueDate) return false;
    return new Date(dueDate).getTime() <= Date.now();
  };

  // Schedule push notification 1 day before due date
  const scheduleDueNotification = (taskText: string, dueDate: Date) => {
    const notifyTime = new Date(dueDate.getTime() - 24 * 60 * 60 * 1000);
    if (notifyTime > new Date()) {
      PushNotification.localNotificationSchedule({
        channelId: 'due-task-channel',
        message: `Task "${taskText}" is due tomorrow!`,
        date: notifyTime,
        allowWhileIdle: true,
      });
    }
  };

  // =========================================
  // 7. Task Management Functions
  // =========================================

  const handleAddTask = () => {
    if (!newTaskText.trim()) return;

    const newTask: Task = {
      text: newTaskText,
      done: false,
      date: new Date().toISOString(),
      dueDate: dueDate?.toISOString() || '',
    };

    if (dueDate) {
      scheduleDueNotification(newTask.text, dueDate);
    }

    setTasks(prev => {
      const updated = [...prev, newTask].sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      });

      saveTasks(updated);
      return updated;
    });

    setNewTaskText('');
    setDueDate(null);

    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const toggleDone = (index: number) => {
    const updated = [...tasks];
    updated[index].done = !updated[index].done;
    setTasks(updated);
    saveTasks(updated);
  };

  const deleteDoneTasks = () => {
    const remaining = tasks.filter(t => !t.done);
    setTasks(remaining);
    saveTasks(remaining);
  };

  // =========================================
  // 8. Render (UI Output)
  // =========================================
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* App Title */}
        <Text style={styles.header}>My Task List</Text>

        {/* Task Input */}
        <TextInput
          style={styles.input}
          placeholder="Add Task"
          value={newTaskText}
          onChangeText={setNewTaskText}
        />

        {/* Action Buttons */}
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={styles.fixedButton}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={styles.buttonText}>Due Date</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.fixedButton, { backgroundColor: '#1c9de7' }]}
            onPress={handleAddTask}
          >
            <Text style={styles.buttonText}>Add Task</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.fixedButton, { backgroundColor: '#FF5555' }]}
            onPress={deleteDoneTasks}
          >
            <Text style={styles.buttonText}>Remove Done</Text>
          </TouchableOpacity>
        </View>

        {/* Date & Time Picker */}
        {showDatePicker && (
          <DateTimePicker
            value={dueDate ?? new Date()}
            mode="date"
            display="default"
            onChange={(event, selectedDate) => {
              setShowDatePicker(false);
              if (selectedDate) {
                setDueDate(new Date(selectedDate));
                setShowTimePicker(true);
              }
            }}
          />
        )}

        {showTimePicker && (
          <DateTimePicker
            value={dueDate ?? new Date()}
            mode="time"
            display="default"
            onChange={(event, selectedTime) => {
              setShowTimePicker(false);
              if (selectedTime && dueDate) {
                const updated = new Date(dueDate);
                updated.setHours(selectedTime.getHours());
                updated.setMinutes(selectedTime.getMinutes());
                setDueDate(updated);
              }
            }}
          />
        )}

        {/* Task List */}
        {tasks.map((item, index) => (
          <View
            key={index}
            style={[styles.taskRow, { opacity: item.done ? 0.3 : 1 }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.taskText}>
                {index + 1}. {item.text}
              </Text>
              <Text
                style={[
                  styles.taskDate,
                  isOverdue(item.dueDate) && !item.done ? { color: 'red' } : {},
                ]}
              >
                Due: {formatDate(item.dueDate)}
              </Text>
            </View>

            {!item.done && (
              <TouchableOpacity
                style={[
                  styles.fixedButton,
                  {
                    backgroundColor:
                      isOverdue(item.dueDate) ? 'red' : 'green',
                    borderColor:
                      isOverdue(item.dueDate) ? 'darkred' : 'transparent',
                    borderWidth: 2,
                  },
                ]}
                onPress={() => toggleDone(index)}
              >
                <Text style={styles.buttonText}>Done</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default MyApp;

