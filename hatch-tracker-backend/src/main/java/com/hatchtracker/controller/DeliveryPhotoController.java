package com.hatchtracker.controller;
import com.hatchtracker.repository.*;
import com.hatchtracker.entity.DeliveryRecord;
import com.hatchtracker.enums.DeliveryStatus;
import com.hatchtracker.service.CloudVideo;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import java.util.UUID;
import javax.imageio.ImageIO;
import javax.imageio.stream.ImageInputStream;
import java.io.*;
@RestController
@RequestMapping("/api/delivery-photos")
@Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
public class DeliveryPhotoController {
 private final DeliveryRecordRepository deliveries; private final AdminUserRepository admins; private final CloudVideo cloud;
 public DeliveryPhotoController(DeliveryRecordRepository deliveries,AdminUserRepository admins,CloudVideo cloud){this.deliveries=deliveries;this.admins=admins;this.cloud=cloud;}
 record View(String url,boolean approved){} record Approval(boolean approved){}
 private DeliveryRecord get(Long id){return deliveries.findByBatch_Id(id).filter(d->d.getDeliveryStatus()==DeliveryStatus.DELIVERED).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Delivery not recorded."));}
 private void lock(){if(admins.lockCapacityGuard().isEmpty())throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);}
 private View view(DeliveryRecord d){return new View(d.getPhotoPublicId()==null?null:cloud.photoUrl(d.getPhotoPublicId()),d.isPhotoApproved());}
 @GetMapping("/{id}") public ResponseEntity<View> read(@PathVariable Long id){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(view(get(id)));}
 @PostMapping("/{id}") public View upload(@PathVariable Long id,@RequestParam("file") MultipartFile file) throws IOException {
  if(file.isEmpty()||file.getSize()>900000)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"JPEG must be below 900 KB.");
  byte[] jpeg=file.getBytes();
  try(ImageInputStream in=ImageIO.createImageInputStream(new ByteArrayInputStream(jpeg))){var readers=ImageIO.getImageReaders(in);if(!readers.hasNext())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid image.");var reader=readers.next();try{reader.setInput(in);if(!reader.getFormatName().equalsIgnoreCase("JPEG")||reader.getWidth(0)>1600||reader.getHeight(0)>1600)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Use an optimized JPEG up to 1600 pixels.");var image=reader.read(0);var out=new ByteArrayOutputStream();ImageIO.write(image,"jpg",out);jpeg=out.toByteArray();}finally{reader.dispose();}}
  lock();var d=get(id);String old=d.getPhotoPublicId(),pid="delivery-"+UUID.randomUUID();cloud.cleanupPhoto(pid,false);cloud.uploadPhoto(pid,jpeg);d.setPhoto(pid);deliveries.saveAndFlush(d);cloud.cleanupPhoto(old,true);return view(d);
 }
 @PutMapping("/{id}") public View approve(@PathVariable Long id,@RequestBody Approval input){lock();var d=get(id);if(d.getPhotoPublicId()==null)throw new ResponseStatusException(HttpStatus.CONFLICT,"No photo.");d.setPhotoApproved(input.approved());return view(d);}
 @DeleteMapping("/{id}") public View delete(@PathVariable Long id){lock();var d=get(id);cloud.cleanupPhoto(d.getPhotoPublicId(),true);d.setPhoto(null);return view(d);}
}
