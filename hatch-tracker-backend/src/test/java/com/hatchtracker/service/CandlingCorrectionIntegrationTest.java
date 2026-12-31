package com.hatchtracker.service;

import com.hatchtracker.controller.BusinessController.BatchEdit;
import com.hatchtracker.controller.BusinessController.BatchInput;
import com.hatchtracker.controller.BusinessController.CustomerInput;
import com.hatchtracker.entity.AdminUser;
import com.hatchtracker.enums.UserRole;
import com.hatchtracker.repository.AdminUserRepository;
import com.hatchtracker.security.AdminPrincipal;
import java.time.LocalDate;
import java.time.ZoneId;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Only enabled against an explicitly provisioned disposable local test database. */
@SpringBootTest
@ActiveProfiles("test")
@TestPropertySource(locations="classpath:application-test.properties",properties={"HT_SHEETS_ENABLED=false"})
@EnabledIfEnvironmentVariable(named="HATCH_CANDLING_CI",matches="true")
@Transactional
class CandlingCorrectionIntegrationTest {
    @Autowired BusinessService service;
    @Autowired AdminUserRepository admins;
    @Autowired DataSource dataSource;
    @Autowired JdbcTemplate db;
    @Autowired WebApplicationContext context;
    MockMvc mvc;
    AdminUser owner,admin;
    BusinessService.BatchView batch;
    LocalDate start;
    @BeforeEach void setup() throws Exception {
        try(var c=dataSource.getConnection()){
            assertEquals("hatch_tracker_test",c.getCatalog());
            assertTrue(c.getMetaData().getURL().startsWith("jdbc:mysql://localhost:3306/hatch_tracker_test"));
        }
        owner=admins.findAll().stream().filter(a->a.getRole()==UserRole.OWNER).findFirst().orElseThrow();
        admin=admins.saveAndFlush(new AdminUser("CI Admin","9000000002",owner.getPasswordHash()));
        assertEquals(UserRole.ADMIN,admin.getRole());
        mvc=MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        start=LocalDate.now(ZoneId.of("Asia/Kolkata")).minusDays(25);
        batch=makeBatch("9000000003",100);
        service.editBatch(batch.id(),new BatchEdit("CANDLE",start.plusDays(10),80,true,null,null,null));
    }
    BusinessService.BatchView makeBatch(String mobile,int eggs){
        return service.create(new BatchInput(null,new CustomerInput(null,"CI village",mobile,"Test","Customer"),eggs,start,start,"PENDING",30,null));
    }
    String endpoint(){return "/api/batches/"+batch.id()+"/candling-correction";}
    String body(int expected,int count){return "{\"expectedVeinedEggs\":"+expected+",\"veinedEggs\":"+count+",\"reason\":\"Count entry error\",\"confirmed\":true}";}
    @Test void zeroVeinedStopsLifecycleButRetainsPayment() throws Exception {
        mvc.perform(post(endpoint()).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(body(80,0)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.hatchingStopped").value(true)).andExpect(jsonPath("$.occupiedEggs").value(0)).andExpect(jsonPath("$.paymentStatus").value("PENDING"));
        assertFalse(service.dashboard().reminders().stream().anyMatch(r->r.batchId().equals(batch.id())));
        mvc.perform(post("/api/batches/"+batch.id()+"/hatch-count").with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content("{\"count\":0}")).andExpect(status().isBadRequest());
        mvc.perform(post(editEndpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"action\":\"PAID\",\"date\":\""+start.plusDays(25)+"\",\"removalConfirmed\":false}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.paymentStatus").value("PAID")).andExpect(jsonPath("$.hatchingStopped").value(true));
        assertFalse(service.dashboard().reminders().stream().anyMatch(r->r.batchId().equals(batch.id())));
    }
    @Test void liveHatchingFromDay19WithSafeAdjustments() throws Exception {
        start=LocalDate.now(ZoneId.of("Asia/Kolkata")).minusDays(19);
        var early=makeBatch("9000000019",20);
        service.editBatch(early.id(),new BatchEdit("CANDLE",start.plusDays(10),12,true,null,null,null));
        String uri="/api/batches/"+early.id()+"/hatch-count";
        mvc.perform(post(uri).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content("{\"count\":5}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.hatchedChicks").value(5)).andExpect(jsonPath("$.occupiedEggs").value(12)).andExpect(jsonPath("$.paymentStatus").value("PENDING"));
        mvc.perform(post(uri).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content("{\"expectedCount\":5,\"count\":6}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.hatchedChicks").value(6));
        mvc.perform(post(uri).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"expectedCount\":6,\"count\":5}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.hatchedChicks").value(5));
        mvc.perform(post(uri).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content("{\"expectedCount\":6,\"count\":7}")).andExpect(status().isConflict());
        mvc.perform(post(uri).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content("{\"expectedCount\":5,\"count\":13}")).andExpect(status().isBadRequest());
        mvc.perform(post(uri).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content("{\"expectedCount\":5,\"count\":-1}")).andExpect(status().isBadRequest());
        assertTrue(service.dashboard().reminders().stream().anyMatch(r->r.batchId().equals(early.id())&&r.action().equals("HATCH")));
        assertFalse(service.dashboard().reminders().stream().anyMatch(r->r.batchId().equals(early.id())&&r.action().equals("DELIVER")));
        mvc.perform(post("/api/batches/"+early.id()+"/edit").with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content("{\"action\":\"CLEAR\",\"date\":\""+start.plusDays(19)+"\",\"removalConfirmed\":true}")).andExpect(status().isBadRequest());
    }
    @Test void liveCountLocksAfterDelivery() throws Exception {
        hatchForDelivery();
        mvc.perform(post(editEndpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(unpaidDeliveryBody(true))).andExpect(status().isOk());
        mvc.perform(post("/api/batches/"+batch.id()+"/hatch-count").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"expectedCount\":60,\"count\":61}")).andExpect(status().isConflict());
    }
    @Test void day19PlacementIsIndependentAndStopsReminder() throws Exception {
        var before=service.dashboard().reminders().stream().filter(r->r.batchId().equals(batch.id())&&r.action().equals("PLACE_DOWN")).findFirst().orElseThrow();
        assertEquals(start.plusDays(19),before.dueDate());
        assertEquals("OVERDUE",before.timing());
        String path="/api/batches/"+batch.id()+"/place-eggs-down";
        mvc.perform(post(path).with(user(new AdminPrincipal(admin))).with(csrf()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.eggsPlacedDownDate").value(LocalDate.now(ZoneId.of("Asia/Kolkata")).toString()))
            .andExpect(jsonPath("$.status").value("CANDLED")).andExpect(jsonPath("$.occupiedEggs").value(80))
            .andExpect(jsonPath("$.currentDay").value(25));
        mvc.perform(post(path).with(user(new AdminPrincipal(owner))).with(csrf())).andExpect(status().isOk());
        assertFalse(service.dashboard().reminders().stream().anyMatch(r->r.batchId().equals(batch.id())&&r.action().equals("PLACE_DOWN")));
        assertTrue(service.dashboard().reminders().stream().anyMatch(r->r.batchId().equals(batch.id())&&r.action().equals("HATCH")));
        var saved=service.batches("").stream().filter(b->b.id().equals(batch.id())).findFirst().orElseThrow();
        assertEquals(0,batch.totalAmount().compareTo(saved.totalAmount()));
        assertEquals(80,saved.occupiedEggs());
    }
    @Test void day19ReminderAppearsOnCorrectDateAndRejectsEarlyConfirmation() throws Exception {
        start=LocalDate.now(ZoneId.of("Asia/Kolkata")).minusDays(19);
        var due=makeBatch("9000000005",20);
        service.editBatch(due.id(),new BatchEdit("CANDLE",start.plusDays(10),15,true,null,null,null));
        assertTrue(service.dashboard().reminders().stream().anyMatch(r->r.batchId().equals(due.id())&&r.action().equals("PLACE_DOWN")&&r.timing().equals("TODAY")));
        start=start.plusDays(1);
        var early=makeBatch("9000000006",20);
        service.editBatch(early.id(),new BatchEdit("CANDLE",start.plusDays(10),15,true,null,null,null));
        String path="/api/batches/"+early.id()+"/place-eggs-down";
        mvc.perform(post(path).with(user(new AdminPrincipal(admin))).with(csrf())).andExpect(status().isBadRequest());
        mvc.perform(post(path).with(user(new AdminPrincipal(admin)))).andExpect(status().isForbidden());
        assertTrue(service.dashboard().reminders().stream().anyMatch(r->r.batchId().equals(early.id())&&r.action().equals("PLACE_DOWN")&&r.timing().equals("UPCOMING")));
    }
    @Test void adminMayIncreaseAndOwnerMayDecrease() throws Exception{
        mvc.perform(post(endpoint()).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(body(80,85)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.veinedEggs").value(85)).andExpect(jsonPath("$.occupiedEggs").value(85)).andExpect(jsonPath("$.totalEggs").value(100));
        mvc.perform(post(endpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(body(85,60)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.veinedEggs").value(60)).andExpect(jsonPath("$.occupiedEggs").value(60));
        var saved=service.batches("").stream().filter(b->b.id().equals(batch.id())).findFirst().orElseThrow();
        assertEquals(0,batch.totalAmount().compareTo(saved.totalAmount()));
        assertEquals(start.plusDays(10),saved.candlingDate());
        assertEquals(batch.batchCode(),saved.batchCode());
        mvc.perform(get("/api/batches/"+batch.id()+"/candling-audit").with(user(new AdminPrincipal(admin))))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].new_veined_eggs").value(60)).andExpect(jsonPath("$[1].new_veined_eggs").value(85));
    }
    @Test void rejectsMissingCsrfAndAnonymousAccess() throws Exception{
        mvc.perform(post(endpoint()).with(user(new AdminPrincipal(admin))).contentType("application/json").content(body(80,85))).andExpect(status().isForbidden());
        mvc.perform(post(endpoint()).with(csrf()).contentType("application/json").content(body(80,85))).andExpect(status().isUnauthorized());
        assertEquals(0L,db.queryForObject("SELECT COUNT(*) FROM candling_audit_history WHERE batch_id=?",Long.class,batch.id()));
    }
    @Test void rejectsStaleCount() throws Exception{
        mvc.perform(post(endpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(body(79,85))).andExpect(status().isConflict());
        assertEquals(0L,db.queryForObject("SELECT COUNT(*) FROM candling_audit_history WHERE batch_id=?",Long.class,batch.id()));
    }
    @Test void rejectsCapacityOverflow() throws Exception{
        makeBatch("9000000004",1920);
        mvc.perform(post(endpoint()).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(body(80,85))).andExpect(status().isConflict());
    }
    @Test void correctionAfterClearanceKeepsSlotsZero() throws Exception{
        service.editBatch(batch.id(),new BatchEdit("HATCH",start.plusDays(21),60,true,null,null,null));
        mvc.perform(post(endpoint()).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(body(80,75)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.occupiedEggs").value(0)).andExpect(jsonPath("$.hatchRate").value(80.0));
    }
    String deliveryBody(boolean confirmed,int amount){
        return "{\"action\":\"DELIVER\",\"date\":\""+LocalDate.now(ZoneId.of("Asia/Kolkata"))+"\",\"count\":60,\"removalConfirmed\":false,\"paymentStatus\":\"PARTIAL\",\"amountReceived\":"+amount+",\"confirmOutstandingDelivery\":"+confirmed+"}";
    }
    void hatchForDelivery(){service.editBatch(batch.id(),new BatchEdit("HATCH",start.plusDays(21),60,true,null,null,null));}
    String editEndpoint(){return "/api/batches/"+batch.id()+"/edit";}
    @Test void ownerMayDeliverPartialAndCollectBalanceLater() throws Exception{
        hatchForDelivery();
        mvc.perform(post(editEndpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(deliveryBody(true,1000))).andDo(org.springframework.test.web.servlet.result.MockMvcResultHandlers.print())
          .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DELIVERED")).andExpect(jsonPath("$.paymentStatus").value("PARTIAL")).andExpect(jsonPath("$.receivedAmount").value(1000)).andExpect(jsonPath("$.remainingAmount").value(2000));
        assertEquals(1L,db.queryForObject("SELECT COUNT(*) FROM payment_audit_history WHERE batch_id=? AND action_type='DELIVERY_WITH_DUE'",Long.class,batch.id()));
        mvc.perform(post(editEndpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"action\":\"COLLECT\",\"date\":\""+LocalDate.now(ZoneId.of("Asia/Kolkata"))+"\",\"amountReceived\":2000,\"removalConfirmed\":false}"))
          .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DELIVERED")).andExpect(jsonPath("$.paymentStatus").value("PAID")).andExpect(jsonPath("$.remainingAmount").value(0)).andExpect(jsonPath("$.receivedAmount").value(3000));
    }
    String unpaidDeliveryBody(boolean confirmed){
        return "{\"action\":\"DELIVER\",\"date\":\""+LocalDate.now(ZoneId.of("Asia/Kolkata"))+"\",\"count\":60,\"removalConfirmed\":false,\"paymentStatus\":\"PENDING\",\"confirmOutstandingDelivery\":"+confirmed+"}";
    }
    @Test void ownerMayDeliverUnpaidAndCollectLater() throws Exception{
        hatchForDelivery();
        mvc.perform(post(editEndpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(unpaidDeliveryBody(true)))
          .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DELIVERED")).andExpect(jsonPath("$.paymentStatus").value("PENDING")).andExpect(jsonPath("$.receivedAmount").value(0)).andExpect(jsonPath("$.remainingAmount").value(3000)).andExpect(jsonPath("$.receipts").isEmpty());
        assertEquals(1L,db.queryForObject("SELECT COUNT(*) FROM payment_audit_history WHERE batch_id=? AND action_type='DELIVERY_WITH_DUE'",Long.class,batch.id()));
        mvc.perform(post(editEndpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"action\":\"COLLECT\",\"date\":\""+LocalDate.now(ZoneId.of("Asia/Kolkata"))+"\",\"amountReceived\":3000,\"removalConfirmed\":false}"))
          .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DELIVERED")).andExpect(jsonPath("$.paymentStatus").value("PAID")).andExpect(jsonPath("$.remainingAmount").value(0)).andExpect(jsonPath("$.receivedAmount").value(3000));
    }
    @Test void ownerMustConfirmUnpaidDelivery() throws Exception{
        hatchForDelivery();
        mvc.perform(post(editEndpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(unpaidDeliveryBody(false))).andExpect(status().isBadRequest());
    }
    @Test void adminCannotAuthorizeUnpaidDelivery() throws Exception{
        hatchForDelivery();
        mvc.perform(post(editEndpoint()).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(unpaidDeliveryBody(true))).andExpect(status().isForbidden());
    }
    @Test void adminCannotAuthorizePartialDelivery() throws Exception{
        hatchForDelivery();
        mvc.perform(post(editEndpoint()).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(deliveryBody(true,1000))).andDo(org.springframework.test.web.servlet.result.MockMvcResultHandlers.print()).andExpect(status().isForbidden());
    }
    @Test void adminCannotCollectPartialOrOutstandingOrDeliverEvenPaid() throws Exception{
        var userAdmin=new AdminPrincipal(admin);
        String today=LocalDate.now(ZoneId.of("Asia/Kolkata")).toString();
        for(String action:java.util.List.of("PARTIAL","COLLECT")){
            mvc.perform(post(editEndpoint()).with(user(userAdmin)).with(csrf()).contentType("application/json").content("{\"action\":\""+action+"\",\"date\":\""+today+"\",\"amountReceived\":1000,\"removalConfirmed\":false}")).andExpect(status().isForbidden());
        }
        mvc.perform(post("/api/batches").with(user(userAdmin)).with(csrf()).contentType("application/json").content("{\"customerId\":"+batch.customer().id()+",\"totalEggs\":10,\"receivedDate\":\""+today+"\",\"paymentStatus\":\"PARTIAL\",\"pricePerEgg\":30,\"amountReceived\":100}")).andExpect(status().isForbidden());
        mvc.perform(post(editEndpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"action\":\"COLLECT\",\"date\":\""+today+"\",\"amountReceived\":1000,\"removalConfirmed\":false}")).andExpect(status().isOk());
        mvc.perform(post(editEndpoint()).with(user(userAdmin)).with(csrf()).contentType("application/json").content("{\"action\":\"PAID\",\"date\":\""+today+"\",\"removalConfirmed\":false}")).andExpect(status().isForbidden());
        mvc.perform(post(editEndpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"action\":\"PAID\",\"date\":\""+today+"\",\"removalConfirmed\":false}")).andExpect(status().isOk());
        hatchForDelivery();
        mvc.perform(post(editEndpoint()).with(user(userAdmin)).with(csrf()).contentType("application/json").content("{\"action\":\"DELIVER\",\"date\":\""+today+"\",\"count\":60,\"removalConfirmed\":false}")).andExpect(status().isForbidden());
        mvc.perform(post(editEndpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"action\":\"DELIVER\",\"date\":\""+today+"\",\"count\":60,\"removalConfirmed\":false}")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DELIVERED"));
    }
    @Test void ownerMustConfirmPartialDelivery() throws Exception{
        hatchForDelivery();
        mvc.perform(post(editEndpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(deliveryBody(false,1000))).andExpect(status().isBadRequest());
    }
    @Test void rejectsCountBelowRecordedChicks() throws Exception{
        service.editBatch(batch.id(),new BatchEdit("HATCH",start.plusDays(21),60,true,null,null,null));
        mvc.perform(post(endpoint()).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(body(80,59))).andExpect(status().isBadRequest());
    }
    @Test void discountsAreOwnerOnlyAndPreserveCashHistory() throws Exception {
        String endpoint="/api/batches/"+batch.id()+"/discount-correction";
        String body="{\"expectedGross\":3000,\"expectedDiscount\":0,\"expectedReceived\":0,\"discount\":200,\"collection\":2800,\"paymentDate\":\""+start.plusDays(1)+"\",\"reason\":\"Discount approved\",\"confirmed\":true}";
        mvc.perform(post(endpoint).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(body)).andExpect(status().isForbidden());
        mvc.perform(post(endpoint).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(body)).andExpect(status().isOk()).andExpect(jsonPath("$.discountAmount").value(200)).andExpect(jsonPath("$.receivedAmount").value(2800)).andExpect(jsonPath("$.remainingAmount").value(0));
        mvc.perform(post(endpoint).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(body)).andExpect(status().isConflict());
        String reversal="{\"expectedGross\":3000,\"expectedDiscount\":200,\"expectedReceived\":2800,\"discount\":0,\"collection\":0,\"reason\":\"Discount reversed\",\"confirmed\":true}";
        mvc.perform(post(endpoint).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(reversal)).andExpect(status().isOk()).andExpect(jsonPath("$.receivedAmount").value(2800)).andExpect(jsonPath("$.remainingAmount").value(200)).andExpect(jsonPath("$.paymentStatus").value("PARTIAL"));
        assertEquals(2L,db.queryForObject("SELECT COUNT(*) FROM payment_audit_history WHERE batch_id=? AND action_type LIKE 'DISCOUNT_%'",Long.class,batch.id()));
    }
    @Test void hatchCorrectionDoesNotMoveSlotsAndRejectsAboveVeined() throws Exception {
        service.editBatch(batch.id(),new BatchEdit("HATCH",start.plusDays(21),50,true,null,null,null));
        String endpoint="/api/batches/"+batch.id()+"/hatch-correction";
        String valid="{\"expectedHatchedChicks\":50,\"hatchedChicks\":60,\"reason\":\"Count corrected\",\"confirmed\":true}";
        mvc.perform(post(endpoint).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(valid.replace("60","81"))).andExpect(status().isBadRequest());
        mvc.perform(post(endpoint).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(valid)).andExpect(status().isOk()).andExpect(jsonPath("$.hatchedChicks").value(60)).andExpect(jsonPath("$.occupiedEggs").value(0));
        mvc.perform(post(endpoint).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(valid)).andExpect(status().isConflict());
        mvc.perform(get("/api/batches/"+batch.id()+"/hatch-audit").with(user(new AdminPrincipal(admin)))).andExpect(status().isOk()).andExpect(jsonPath("$[0].reason").value("Count corrected"));
    }
    @Test void dayZeroScheduleAndLateDelivery() throws Exception{
        assertEquals(start.plusDays(10),batch.scheduledCandlingDate());assertEquals(start.plusDays(21),batch.scheduledHatchingDate());
        service.editBatch(batch.id(),new BatchEdit("HATCH",start.plusDays(21),50,true,null,null,null));
        String uri="/api/batches/"+batch.id()+"/edit";
        String body="{\"action\":\"DELIVER\",\"date\":\""+start.plusDays(23)+"\",\"count\":50,\"paymentStatus\":\"PAID\",\"removalConfirmed\":true}";
        mvc.perform(post(uri).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(body)).andExpect(status().isOk()).andExpect(jsonPath("$.deliveryDate").value(start.plusDays(23).toString()));
    }
}


