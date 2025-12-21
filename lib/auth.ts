import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";

export function subscribeToAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}
