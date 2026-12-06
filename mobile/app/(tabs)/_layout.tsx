import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router/js-tabs";
import { useSession, useSetup } from "../../src/session";
import { colors } from "../../src/theme";
import type { IconName } from "../../src/ui";

// Both roles share the files. Tabs of the other role are not mounted.
const tabs: [name: string, title: string, icon: IconName, role?: "Owner" | "Member"][] = [
  ["index", "Dashboard", "grid-outline"],
  ["meals", "Meals", "restaurant-outline", "Owner"],
  ["bazar", "Bazar", "basket-outline", "Owner"],
  ["members", "Members", "people-outline", "Owner"],
  ["my-meals", "My Meals", "restaurant-outline", "Member"],
  ["expenses", "My Expenses", "receipt-outline", "Member"],
  ["payments", "Payments", "wallet-outline", "Member"],
  ["more", "More", "menu-outline"],
];

export default function TabLayout() {
  const role = useSession().user?.role;
  const mess = useSetup().data?.settings.messName;
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.brand, tabBarInactiveTintColor: colors.soft, tabBarLabelStyle: { fontSize: 11, lineHeight: 15 }, tabBarItemStyle: { paddingHorizontal: 0 }, headerStyle: { backgroundColor: colors.panel }, headerTitleStyle: { color: colors.ink }, sceneStyle: { backgroundColor: colors.canvas } }}>
      {tabs.map(([name, title, icon, only]) => (
        <Tabs.Protected key={name} guard={!only || only === role}>
          <Tabs.Screen name={name} options={{ title, headerTitle: name === "index" ? mess ?? "Smart Mess" : title, tabBarIcon: ({ focused, size }) => <Ionicons name={icon} color={focused ? colors.brand : colors.soft} size={size} /> }} />
        </Tabs.Protected>
      ))}
    </Tabs>
  );
}
