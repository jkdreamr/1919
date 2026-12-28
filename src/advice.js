// A line of help is there to be read, not to live in the middle of the picture.
// It goes once it has been read, comes back when it says something new, and
// again after a while for whoever has not got any further. Counts and keys stay.
const stays=/[━●→↓\d]|\b(Hold|Shift|Space|WASD|[A-Z] (to|and))\b/
export const readFor=8,quietFor=34,again=6
export class Advice{
  text=''
  at=0
  show(text,clock){
    if(!text) return this.text=''
    if(text!==this.text || clock<this.at){
      this.text=text
      this.at=clock
    }
    if(stays.test(text)) return text
    const past=clock-this.at-readFor
    return past<0 || past%(quietFor+again)>quietFor?text:''
  }
}
