/** Page de développement (absente du build de production) : toutes les poses. */
import { EXERCISES } from "../exercises";
import { Figure } from "../Figure";

export default function ExerciseSheet() {
  return (
    <div className="grid grid-cols-2 gap-3 bg-white p-3">
      {Object.values(EXERCISES).map((e) => (
        <div key={e.id} className="rounded-xl border border-line p-2">
          <p className="text-[12px] font-bold">{e.name}</p>
          <div className="grid grid-cols-3">
            {[0, 0.5, 1].map((t) => (
              <Figure key={t} exercise={e} frozenAt={t} className="w-full" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
