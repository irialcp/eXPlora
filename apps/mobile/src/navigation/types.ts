import type { EventDTO } from '@explora/shared';

export type RootStackParamList = {
  MainTabs: undefined;
  EventDetail: { event: EventDTO };
};

export type MainTabParamList = {
  Map: undefined;
  Profile: undefined;
};
