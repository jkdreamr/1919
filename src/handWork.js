// What a prompt has his hands do when the scene does not say otherwise.
const verbs={
  tie:/^(tie|untie|strike|break)/i,key:/^(unlock|try the keys)/i,sweep:/^(sweep|brush)/i,wash:/^wash/i,write:/^(write|take the book)/i,
  push:/^(open|push|lean|heave|knock|throw|put your shoulder|heap)/i,ladle:/^(fill|stir|pour|put the handful|put all)/i,
  aid:/^(wind|bind|bandage|treat|dress|patch|hold the wound|look at)/i,none:/^(tell|hum|sing|ask|blow|hold the light|call|listen|eat)/i
}
export const workFor=label=>Object.keys(verbs).find(kind=>verbs[kind].test(label))??'grab'
