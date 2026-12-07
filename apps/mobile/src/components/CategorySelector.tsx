import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EVENT_CATEGORIES, type EventCategory } from '@explora/shared';
import { CATEGORY_META } from '../utils/categories';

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
            style={[
              styles.chip,
              isSelected
                ? { backgroundColor: meta.color, borderColor: meta.color }
                : styles.chipUnselected,
            ]}
          >
            <View
              style={[
                styles.dot,
                { backgroundColor: isSelected ? '#FFFFFF' : meta.color },
              ]}
            />
            <Text style={[styles.label, isSelected ? styles.labelSelected : styles.labelUnselected]}>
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
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  chipUnselected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D1D5DB',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
  labelSelected: {
    color: '#FFFFFF',
  },
  labelUnselected: {
    color: '#1F2937',
  },
});
