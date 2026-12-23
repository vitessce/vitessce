import type { AnnotationStory } from '@vitessce/schemas';

/** A view which responds to annotation frames. */
export type AnnotatableView = { uid: string; component: string };

/** Returns the current coordination values of a view. */
export type GetViewCoordinationValues = (
  viewUid: string, coordinationTypes: string[],
) => Record<string, unknown>;

export type AnnotationControllerProps = {
  story: AnnotationStory | null;
  frameIndex: number | null;
  onFrameIndexChange: (frameIndex: number | null) => void;
  onStoryChange: (story: AnnotationStory) => void;
  canEdit: boolean;
  isEditing: boolean;
  onEditingChange: (isEditing: boolean) => void;
  onCreateStory: () => void;
  isOverlayVisible: boolean;
  onOverlayVisibleChange: (isOverlayVisible: boolean) => void;
  isSemanticZoomEnabled: boolean;
  onSemanticZoomChange: (isSemanticZoomEnabled: boolean) => void;
  onRecenter: () => void;
  views: AnnotatableView[];
  getViewCoordinationValues: GetViewCoordinationValues;
};
