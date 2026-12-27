import { navigate } from '../../app/router.js'
export const DIFFICULTIES = {
  types: { label: 'Choosing Java data types', question: 'Can you help me understand how to choose a Java data type for the values in this activity?' },
  indexes: { label: 'Understanding array indexes', question: 'Can you explain how array indexes relate to the slots in this activity?' },
  task: { label: 'Connecting output to Your Task', question: 'My code runs, but I am not sure how its result relates to Your Task; can you guide me?' },
  stuck: { label: 'Finding another way to understand', question: 'I have tried this activity several times; can you explain its main idea in another way?' },
  recovery: { label: 'Revising a debugging discovery', question: 'I passed validation after encountering an error; can you help me revise the Java concept in this activity?' },
  explore: { label: 'Exploring the activity concept', question: 'Can you help me connect the Java concept in this activity to what happens in the game?' },
}
export function openJourneyAssist(activityId, difficulty) {
  navigate(`/activities/${encodeURIComponent(activityId)}?tab=assist&difficulty=${Object.hasOwn(DIFFICULTIES, difficulty) ? difficulty : 'explore'}`)
}
