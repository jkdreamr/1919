// The same valley by somebody who is neither kind nor careful, and by one who
// means well and gets half of it wrong.
import {check} from '../tools/play/valley.mjs'

check({seed:2,mode:'careless',deeds:['printerLeft']})
check({seed:3,difficulty:'veteran',praise:true,send:'minjae',letter:false,tidy:false,go:false,chalk:false,doors:false})
console.log('rough valley ok')
