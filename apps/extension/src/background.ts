async function activate(tab:chrome.tabs.Tab) {
  if(!tab.id||!tab.windowId||!/^https?:/.test(tab.url??""))return;
  try {
    await chrome.sidePanel.open({windowId:tab.windowId});
    await chrome.scripting.executeScript({target:{tabId:tab.id},files:["content.js"]});
    await chrome.storage.session.set({activeTabId:tab.id});
    void chrome.runtime.sendMessage({type:"BOLSETU_ACTIVATED",tabId:tab.id}).catch(()=>{});
  } catch { /* Chrome shows restricted-page and permission failures in the side panel. */ }
}
chrome.action.onClicked.addListener(tab=>{void activate(tab);});
chrome.commands.onCommand.addListener(command=>{
  if(command==="activate-bolsetu")void chrome.tabs.query({active:true,currentWindow:true}).then(tabs=>{if(tabs[0])void activate(tabs[0]);});
});
chrome.runtime.onMessage.addListener((message,sender)=>{
  if(message.type==="OPEN_BOLSETU"&&sender.tab)void activate(sender.tab);
});
