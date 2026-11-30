package com.hatchtracker.controller;
import com.hatchtracker.entity.*;
import com.hatchtracker.enums.BatchStatus;
import com.hatchtracker.repository.*;
import com.hatchtracker.service.CloudVideo;
import jakarta.servlet.http.HttpSession;
import java.util.Map;
import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.transaction.annotation.*;
import org.springframework.http.*;
import org.springframework.web.server.ResponseStatusException;
@RestController
@RequestMapping("/api/feedback")
@Transactional(isolation=Isolation.READ_COMMITTED)
public class FeedbackController {
 private final CloudVideo cloud; private final FeedbackVideoRepository videos; private final IncubationBatchRepository batches; private final AdminUserRepository admins; private final CandlingRecordRepository candles; private final HatchingRecordRepository hatches;
 public FeedbackController(CloudVideo cloud,FeedbackVideoRepository videos,IncubationBatchRepository batches,AdminUserRepository admins,CandlingRecordRepository candles,HatchingRecordRepository hatches){this.cloud=cloud;this.videos=videos;this.batches=batches;this.admins=admins;this.candles=candles;this.hatches=hatches;}
 record View(boolean available,boolean consent,boolean approved,boolean eligible,String url,Long sizeBytes){}
 private IncubationBatch batch(Long id){return batches.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found"));}
 private void lock(){if(admins.lockCapacityGuard().isEmpty())throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);}
 private boolean eligible(IncubationBatch b){var c=candles.findByBatch_Id(b.getId()).orElse(null);var h=hatches.findByBatch_Id(b.getId()).orElse(null);return c!=null&&h!=null&&c.getVeinedEggs()>0&&100L*h.getHatchedChicks()>=70L*c.getVeinedEggs()&&(b.getStatus()==BatchStatus.HATCHED||b.getStatus()==BatchStatus.DELIVERED);}
 private View view(IncubationBatch b){var v=videos.findByBatch_Id(b.getId()).orElse(null);return new View(v!=null,v!=null&&v.isCustomerConsent(),v!=null&&v.isPublicVisible()&&eligible(b),eligible(b),v==null?null:cloud.playback(v.getPublicId(),v.getVideoFormat()),v==null?null:v.getFileSizeBytes());}
 @GetMapping("/{id}") public ResponseEntity<View> get(@PathVariable Long id){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(view(batch(id)));}
 private void checkBatch(IncubationBatch b){if(b.getStatus()!=BatchStatus.HATCHED&&b.getStatus()!=BatchStatus.DELIVERED)throw new IllegalArgumentException("Record hatching first.");}
 @PostMapping("/{id}/authorize") public Map<String,Object> authorize(@PathVariable Long id,HttpSession session){var b=batch(id);checkBatch(b);String pid="batch-"+b.getId()+"-"+UUID.randomUUID();var result=cloud.authorize(pid);session.setAttribute("feedback-upload-"+id,pid);return result;}
 record Completion(String publicId){}
 @PostMapping("/{id}/complete") public View complete(@PathVariable Long id,@RequestBody Completion input,HttpSession session){
  String attr="feedback-upload-"+id; Object pending=session.getAttribute(attr);
  if(pending==null||!pending.equals(input.publicId()))throw new ResponseStatusException(HttpStatus.CONFLICT,"Upload authorization expired or replaced.");
  String pid=input.publicId();var r=cloud.resource(pid);
  lock();var b=batch(id);checkBatch(b);
  if(!pid.equals(r.get("public_id"))||!"authenticated".equals(r.get("type"))||!"video".equals(r.get("resource_type")))throw new IllegalArgumentException("Invalid uploaded asset.");
  var existing=videos.findByBatch_Id(id).orElse(null);if(existing!=null&&pid.equals(existing.getPublicId()))return view(b);
  cloud.cleanup(pid,false);
  long bytes=((Number)r.get("bytes")).longValue();String format=(String)r.get("format");
  if(bytes<=0||bytes>90L*1024*1024||!java.util.Set.of("mp4","mov","webm").contains(format))throw new IllegalArgumentException("Invalid video format or size above 90 MiB.");
  String asset=(String)r.get("asset_id"),url=(String)r.get("secure_url");Object rawDuration=r.get("duration");
  if(rawDuration==null && r.get("image_metadata") instanceof Map<?,?> metadata) rawDuration=metadata.get("duration");
  if(rawDuration==null) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,"Cloudinary did not return video duration metadata.");
  BigDecimal duration;
  try {duration=new BigDecimal(rawDuration.toString());} catch(NumberFormatException e){throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,"Invalid Cloudinary video duration.");}
  if(duration.signum()<=0)throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,"Cloudinary video duration must be positive.");
  var v=videos.findByBatch_Id(id).orElse(null);if(v==null)v=new FeedbackVideo(b,asset,pid,url,null,format,bytes,duration);else if(!pid.equals(v.getPublicId())){cloud.cleanup(v.getPublicId(),true);v.replaceVideo(asset,pid,url,null,format,bytes,duration);}
  hatches.findByBatch_Id(id).ifPresent(h->h.setPublicVisible(false));videos.saveAndFlush(v);return view(b);
 }
 record HistoryApproval(boolean approved, boolean identityConsent){}
 record HistoryView(boolean approved,boolean eligible,boolean identityConsent){}
 @GetMapping("/{id}/history") public ResponseEntity<HistoryView> history(@PathVariable Long id){var b=batch(id);return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new HistoryView(hatches.findByBatch_Id(id).map(HatchingRecord::isPublicVisible).orElse(false)&&eligible(b),eligible(b),hatches.findByBatch_Id(id).map(HatchingRecord::isPublicIdentityConsent).orElse(false)));}
 @PutMapping("/{id}/history") public HistoryView approveHistory(@PathVariable Long id,@RequestBody HistoryApproval input){lock();var b=batch(id);checkBatch(b);if(input.approved()&&!eligible(b))throw new IllegalArgumentException("At least 70% hatch rate required.");var h=hatches.findByBatch_Id(id).orElseThrow();h.setPublicVisible(input.approved());h.setPublicIdentityConsent(input.approved()&&input.identityConsent());if(!input.approved())videos.findByBatch_Id(id).ifPresent(FeedbackVideo::unpublishVideo);return new HistoryView(input.approved(),eligible(b),h.isPublicIdentityConsent());}
 record Approval(boolean consent,boolean approved){}
 @PutMapping("/{id}") public View approve(@PathVariable Long id,@RequestBody Approval input){lock();var b=batch(id);var v=videos.findByBatch_Id(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));if(input.consent())v.grantCustomerConsent();else v.revokeCustomerConsent();if(input.approved()){if(!input.consent()||!eligible(b))throw new IllegalArgumentException("Consent and at least 70% hatch rate required.");v.publishVideo(true);}else v.unpublishVideo();hatches.findByBatch_Id(id).ifPresent(h->h.setPublicVisible(input.approved()));videos.saveAndFlush(v);return view(b);}
 @DeleteMapping("/{id}") public View delete(@PathVariable Long id){lock();var b=batch(id);videos.findByBatch_Id(id).ifPresent(v->{cloud.cleanup(v.getPublicId(),true);videos.delete(v);});hatches.findByBatch_Id(id).ifPresent(h->h.setPublicVisible(false));videos.flush();return view(b);}
}
