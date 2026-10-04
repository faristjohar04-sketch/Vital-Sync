import React from "react";
import { Text, type StyleProp, type TextStyle } from "react-native";

interface MissionXpReceiptProps {
  xpEarned: number;
  labelStyle?: StyleProp<TextStyle>;
  valueStyle?: StyleProp<TextStyle>;
}

export function MissionXpReceipt({
  xpEarned,
  labelStyle,
  valueStyle,
}: MissionXpReceiptProps) {
  const alreadyCredited = xpEarned === 0;

  return (
    <>
      <Text style={labelStyle}>{alreadyCredited ? "XP STATUS" : "XP SECURED"}</Text>
      <Text
        testID="mission-xp-receipt-value"
        style={valueStyle}
        accessibilityLabel={
          alreadyCredited
            ? "Mission XP already credited. No additional XP awarded."
            : `${xpEarned} XP secured`
        }
      >
        {alreadyCredited ? "ALREADY CREDITED" : `+${xpEarned} XP`}
      </Text>
    </>
  );
}