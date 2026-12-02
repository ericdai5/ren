// Where the middle of the character's body is this frame, in viewport pixels.
export type Step = { x: number; y: number; dt: number };

type Follower = (step: Step) => void;

const followers = new Set<Follower>();

export function followCharacter(follower: Follower) {
  followers.add(follower);
  return () => {
    followers.delete(follower);
  };
}

export function reportStep(step: Step) {
  followers.forEach((follower) => follower(step));
}
