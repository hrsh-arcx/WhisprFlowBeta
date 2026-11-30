import {describe,it,expect,vi} from "vitest";
import {Sessions} from "../../apps/server/src/sessions";
import {fixture} from "../fixtures/snapshot";
describe("approval lifetime",()=>{
  it("expires an approved snapshot and refuses its reuse",()=>{
    const sessions=new Sessions(),created=sessions.create(),identity=sessions.auth(created.token),snapshot=fixture(true);
    const review=sessions.createReview(identity,snapshot,"self");
    sessions.decide(identity,review.id,"approve",review.snapshotHash);
    const time=vi.spyOn(Date,"now").mockReturnValue(review.expiresAt+1);
    try{
      expect(sessions.publicState(identity)).toMatchObject({review:{status:"expired"}});
      expect(()=>sessions.submit(identity,snapshot,review.id)).toThrow("fresh approval");
    }finally{time.mockRestore();}
  });
});
