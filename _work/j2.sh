S=$1; shift; for a in "$@"; do set -- $a; timeout 100 node _work/jump.cjs $S/$1.png $2 $3 $4 $5 $6 & done; wait
