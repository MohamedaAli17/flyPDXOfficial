import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { BottomTabBar } from '../components/BottomTabBar';
import { DineScreen } from '../screens/DineScreen';
import { FlightsScreen } from '../screens/FlightsScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { MapScreen } from '../screens/MapScreen';
import { ProfileScreen } from '../screens/ProfileScreen';

export type ProfilePanel = 'boardingPass' | 'security' | 'parking' | 'savedFlights' | 'settings';

export type RootTabParamList = {
  Home: undefined;
  Flights: undefined;
  Map: undefined;
  Dine: undefined;
  Profile: { openPanel?: ProfilePanel } | undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

export function TabNavigator() {
  return (
    <Tab.Navigator
      initialRouteName="Home"
      tabBar={(props) => <BottomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Flights" component={FlightsScreen} />
      <Tab.Screen name="Map" component={MapScreen} />
      <Tab.Screen name="Dine" component={DineScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
