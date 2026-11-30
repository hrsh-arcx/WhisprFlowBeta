import type { FieldDescriptor, PageSnapshot } from "@bolsetu/core";
export function fixture(values=false):PageSnapshot {
  const field=(id:string,label:string,value:string,kind:FieldDescriptor["kind"]="text"):FieldDescriptor=>({id,label,value:values?value:"",kind,formId:"utility",required:true,disabled:false,sensitive:false,valid:values});
  return {documentId:"document-1",revision:1,url:"http://localhost:3000/demo/utility",title:"Electricity demo",excerpt:"Consumer service request",
    fields:[field("bs-1","Consumer name","Rameshwar Prasad"),field("bs-2","Consumer number","04029110"),field("bs-3","Mobile number","9876543210","tel"),
      {...field("bs-4","District","varanasi","select"),options:[{value:"varanasi",label:"Varanasi"},{value:"patna",label:"Patna"}]},
      field("bs-5","Declaration","Yes","checkbox")]};
}
