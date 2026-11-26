// Runs on the shell and on bookmarked standalone previews. A blocked deletion
// remains pending until the last tab running the retired viewer releases it.
export function clearPreviewSeeds(){
  try{
    for(const key of Object.keys(localStorage))
      if(key.startsWith('milestone.seedClock.'))localStorage.removeItem(key);
  }catch{}
  try{indexedDB.deleteDatabase('milestone.eraGrowth.preview');}catch{}
}
clearPreviewSeeds();
