import { router } from "expo-router";
import { useState } from "react";
import { TextInput } from "react-native";
import { Button } from "../../src/button";
import { date } from "../../src/format";
import { useMembers } from "../../src/session";
import { colors, styles as s } from "../../src/theme";
import { Card, Empty, Loaded, Row, Screen } from "../../src/ui";

export default function MembersScreen() {
  const query = useMembers();
  const [search, setSearch] = useState("");
  return (
    <Screen queries={[query]} footer={<Button label="Add member" onPress={() => router.push("/member-form")} />}>
      <TextInput accessibilityLabel="Search members" placeholder="Search name or phone" placeholderTextColor={colors.soft} style={s.input} value={search} onChangeText={setSearch} />
      <Loaded query={query}>
        {(all) => {
          const list = all.filter((m) => `${m.fullName} ${m.phone}`.toLowerCase().includes(search.trim().toLowerCase()));
          return <Card title={`${all.filter((m) => m.isActive).length} active members`}>{list.map((m, i) => <Row key={m.id} first={i === 0} title={m.fullName} note={m.isActive ? m.phone : `Left ${m.leavingDate ? date(m.leavingDate) : ""}`} onPress={() => router.push(`/members/${m.id}`)} />)}{!list.length && <Empty text="Nobody found." />}</Card>;
        }}
      </Loaded>
    </Screen>
  );
}
