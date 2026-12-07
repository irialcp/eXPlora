import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EVENT_CATEGORIES, type EventCategory } from '@explora/shared';
import { CATEGORY_META } from '../utils/categories';
import { THEME } from '../utils/theme';

interface CategorySelectorProps {
  selected: EventCategory[];
  onChange: (next: EventCategory[]) => void;
  disabled?: boolean;
}

export function CategorySelector({ selected, onChange, disabled = false }: CategorySelectorProps) {
  const toggleCategory = (cat: EventCategory) => {
    if (disabled) {
      return;
    }
    if (selected.includes(cat)) {
      onChange(selected.filter((item) => item !== cat));
    } else {
      onChange([...selected, cat]);
    }
  };

  return (
    <View style={styles.grid}>
      {EVENT_CATEGORIES.map((cat) => {
        const meta = CATEGORY_META[cat];
        const isSelected = selected.includes(cat);

        return (
          <Pressable
            key={cat}
            onPress={() => toggleCategory(cat)}
            disabled={disabled}
            style={({ pressed }) => [
              styles.chip,
              isSelected
                ? {
                    backgroundColor: meta.badgeBg,
                    borderColor: meta.color,
                  }
                : styles.chipUnselected,
              pressed && styles.chipPressed,
            ]}
          >
            <Text style={styles.emoji}>{meta.emoji}</Text>
            <Text
              style={[
                styles.label,
                { color: isSelected ? meta.color : THEME.textPrimary },
              ]}
            >
              {meta.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: THEME.radiusPill,
    borderWidth: 1.5,
  },
  chipUnselected: {
    backgroundColor: THEME.inputBg,
    borderColor: THEME.borderStrong,
  },
  chipPressed: {
    opacity: 0.8,
  },
  emoji: {
    fontSize: 15,
    marginRight: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
  },
});
