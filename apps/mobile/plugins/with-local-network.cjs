const {withAndroidManifest}=require("@expo/config-plugins");
module.exports=function withLocalNetwork(config){
  return withAndroidManifest(config,mod=>{
    const application=mod.modResults.manifest.application[0];
    // The hackathon server runs over local HTTP. Production builds should use HTTPS.
    application.$["android:usesCleartextTraffic"]="true";
    return mod;
  });
};
