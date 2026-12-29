package com.hatchtracker.service;

import com.hatchtracker.entity.AdminUser;
import com.hatchtracker.enums.UserRole;
import com.hatchtracker.repository.AdminUserRepository;
import com.hatchtracker.security.AdminPrincipal;
import java.time.*;
import javax.sql.DataSource;
import org.junit.jupiter.api.*;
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

@SpringBootTest
@ActiveProfiles("test")
@TestPropertySource(locations="classpath:application-test.properties",properties={"HT_SHEETS_ENABLED=false"})
@EnabledIfEnvironmentVariable(named="HATCH_FINANCE_CI",matches="true")
@Transactional
class FinanceIntegrationTest {
    @Autowired AdminUserRepository admins;
    @Autowired BusinessService business;
    @Autowired RecoveryMirror mirror;
    @Autowired com.hatchtracker.repository.PaymentRepository payments;
    @Autowired DataSource dataSource;
    @Autowired JdbcTemplate db;
    @Autowired WebApplicationContext context;
    MockMvc mvc;
    AdminUser owner,admin;
    LocalDate day;
    @BeforeEach void setup() throws Exception{
        try(var c=dataSource.getConnection()){
            assertEquals("hatch_tracker_test",c.getCatalog());
            assertTrue(c.getMetaData().getURL().startsWith("jdbc:mysql://localhost:3306/hatch_tracker_test"));
        }
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM finance_opening",Integer.class));
        owner=admins.findAll().stream().filter(a->a.getRole()==UserRole.OWNER).findFirst().orElseThrow();
        admin=admins.saveAndFlush(new AdminUser("Finance CI Admin","9000000017",owner.getPasswordHash()));
        mvc=MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        day=LocalDate.now(ZoneId.of("Asia/Kolkata"));
    }
    String setupBody(){return "{\"startDate\":\""+day+"\",\"bankBalance\":10000,\"nagababuShare\":5000,\"sasiShare\":5000,\"confirmed\":true}";}
    void initialize() throws Exception{
        mvc.perform(post("/api/finance/setup").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(setupBody()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.configured").value(true));
    }
    String entry(String key,String type,String partner,int amount){return "{\"requestKey\":\""+key+"\",\"type\":\""+type+"\",\"partner\":\""+partner+"\",\"amount\":"+amount+",\"date\":\""+day+"\",\"reason\":\"CI test\",\"notes\":\"\",\"reserve\":0}";}
    @Test void anonymousAndAdminSetupDenied() throws Exception{
        mvc.perform(get("/api/finance")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/finance/setup").with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(setupBody())).andExpect(status().isForbidden());
    }
    @Test void independentWithdrawalsAndAuditEdit() throws Exception{
        initialize();
        mvc.perform(post("/api/finance/entries").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(entry("finance-test-withdraw-n","WITHDRAWAL","Nagababu",2000)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.partners[0].withdrawn").value(2000));
        mvc.perform(post("/api/finance/entries").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(entry("finance-test-withdraw-s","WITHDRAWAL","Sasi",500)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.partners[1].withdrawn").value(500)).andExpect(jsonPath("$.withdrawals").value(2500));
        long id=db.queryForObject("SELECT entry_id FROM finance_entries WHERE request_key='finance-test-withdraw-s'",Long.class);
        mvc.perform(put("/api/finance/entries/"+id).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"expectedVersion\":0,\"amount\":400,\"date\":\""+day+"\",\"reason\":\"Withdrawal\",\"notes\":\"\",\"correctionReason\":\"Entry mistake\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.withdrawals").value(2400));
        mvc.perform(get("/api/finance/audit").with(user(new AdminPrincipal(owner)))).andExpect(status().isOk()).andExpect(jsonPath("$[0].reason").value("Entry mistake"));
    }
    @Test void adminCanReadButCannotDirectlyWriteFinance() throws Exception{
        initialize();
        mvc.perform(get("/api/finance").with(user(new AdminPrincipal(admin)))).andExpect(status().isOk()).andExpect(jsonPath("$.owner").value(false)).andExpect(jsonPath("$.partners.length()").value(2));
        for(String path:java.util.List.of("/api/finance/audit","/api/payments/overview"))
            mvc.perform(get(path).with(user(new AdminPrincipal(admin)))).andExpect(status().isForbidden());
        for(String type:java.util.List.of("EXPENSE","WITHDRAWAL"))
            mvc.perform(post("/api/finance/entries").with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(entry("finance-denied-"+type,type,"Nagababu",1000))).andExpect(status().isForbidden());
        mvc.perform(post("/api/finance/settle").with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content("{}")).andExpect(status().isForbidden());
        mvc.perform(put("/api/finance/entries/1").with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content("{}")).andExpect(status().isForbidden());
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM finance_entries",Integer.class));
        mvc.perform(get("/api/finance").with(user(new AdminPrincipal(owner)))).andExpect(status().isOk());
    }
    @Test void expenseApprovalDebitsOnceAndRejectsWithoutDebit() throws Exception{
        initialize();
        String path="/api/finance/expense-requests";
        String body=entry("expense-request-ci-01","EXPENSE","Nagababu",1000);
        mvc.perform(post(path).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.balance").value(10000)).andExpect(jsonPath("$.partners[0].remaining").value(5000)).andExpect(jsonPath("$.expenseRequests[0].status").value("PENDING"));
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM finance_entries",Integer.class));
        long id=db.queryForObject("SELECT request_id FROM finance_expense_requests WHERE request_key='expense-request-ci-01'",Long.class);
        String approve="{\"decision\":\"APPROVED\",\"confirmed\":true}";
        mvc.perform(post(path+"/"+id+"/review").with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(approve)).andExpect(status().isForbidden());
        mvc.perform(post(path+"/"+id+"/review").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(approve))
            .andExpect(status().isOk()).andExpect(jsonPath("$.balance").value(9000)).andExpect(jsonPath("$.partners[0].remaining").value(4500)).andExpect(jsonPath("$.partners[1].remaining").value(4500)).andExpect(jsonPath("$.expenseRequests[0].status").value("APPROVED"));
        mvc.perform(post(path+"/"+id+"/review").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(approve)).andExpect(status().isConflict());
        mvc.perform(post(path).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(entry("expense-request-ci-02","EXPENSE","Nagababu",500))).andExpect(status().isOk());
        long rejected=db.queryForObject("SELECT request_id FROM finance_expense_requests WHERE request_key='expense-request-ci-02'",Long.class);
        mvc.perform(post(path+"/"+rejected+"/review").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"decision\":\"REJECTED\",\"confirmed\":true}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.balance").value(9000)).andExpect(jsonPath("$.expenseRequests[0].status").value("REJECTED"));
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM finance_entries",Integer.class));
    }
    @Test void adminSeesFullHistoryAndBatchPendingDetails() throws Exception{
        initialize();
        mvc.perform(post("/api/batches").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"customer\":{\"village\":\"CI village\",\"phoneNumber\":\"9000000018\",\"firstName\":\"Finance\",\"lastName\":\"Customer\"},\"totalEggs\":10,\"receivedDate\":\""+day+"\",\"incubationStartDate\":\""+day+"\",\"paymentStatus\":\"PARTIAL\",\"pricePerEgg\":30,\"amountReceived\":100}")).andExpect(status().isCreated());
        mvc.perform(post("/api/finance/entries").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(entry("finance-owner-withdraw-ci","WITHDRAWAL","Nagababu",100))).andExpect(status().isOk());
        mvc.perform(get("/api/finance").with(user(new AdminPrincipal(admin))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.owner").value(false)).andExpect(jsonPath("$.entries[?(@.type=='COLLECTION')]").isNotEmpty()).andExpect(jsonPath("$.entries[?(@.type=='WITHDRAWAL')]").isNotEmpty()).andExpect(jsonPath("$.pendingPayments[0].payable").value(300)).andExpect(jsonPath("$.pendingPayments[0].paid").value(100)).andExpect(jsonPath("$.pendingPayments[0].pending").value(200)).andExpect(jsonPath("$.pendingPayments[0].lastPaidDate").value(day.toString()));
    }
    @Test void deleteRequestKeepsLedgerUnchangedAndCannotDeleteApproved() throws Exception{
        initialize();
        String path="/api/finance/expense-requests",del="{\"decision\":\"DELETE\",\"confirmed\":true}";
        mvc.perform(post(path).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(entry("expense-delete-ci-01","EXPENSE","Nagababu",1000))).andExpect(status().isOk());
        long id=db.queryForObject("SELECT request_id FROM finance_expense_requests WHERE request_key='expense-delete-ci-01'",Long.class);
        mvc.perform(post(path+"/"+id+"/review").with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(del)).andExpect(status().isForbidden());
        mvc.perform(post(path+"/"+id+"/review").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(del)).andExpect(status().isOk()).andExpect(jsonPath("$.balance").value(10000)).andExpect(jsonPath("$.expenseRequests[0].status").value("DELETED_PENDING"));
        mvc.perform(post(path+"/"+id+"/review").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"decision\":\"APPROVED\",\"confirmed\":true}")).andExpect(status().isConflict());
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM finance_entries",Integer.class));
        mvc.perform(post(path).with(user(new AdminPrincipal(admin))).with(csrf()).contentType("application/json").content(entry("expense-delete-ci-02","EXPENSE","Nagababu",500))).andExpect(status().isOk());
        long approved=db.queryForObject("SELECT request_id FROM finance_expense_requests WHERE request_key='expense-delete-ci-02'",Long.class);
        mvc.perform(post(path+"/"+approved+"/review").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"decision\":\"APPROVED\",\"confirmed\":true}")).andExpect(status().isOk());
        mvc.perform(post(path+"/"+approved+"/review").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(del)).andExpect(status().isConflict());
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM finance_entries",Integer.class));
    }
    @Test void noDuplicateExpense() throws Exception{
        initialize();
        String body=entry("finance-test-expense-2","EXPENSE","Nagababu",1000);
        mvc.perform(post("/api/finance/entries").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(body)).andExpect(status().isOk());
        mvc.perform(post("/api/finance/entries").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(body)).andExpect(status().isConflict());
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM finance_entries",Integer.class));
    }
    @Test void rejectsUnneededManualTransactionTypes() throws Exception{
        initialize();
        for(String type:java.util.List.of("INVESTMENT","PERSONAL_EXPENSE","REIMBURSEMENT")){
            mvc.perform(post("/api/finance/entries").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(entry("finance-disabled-"+type,type,"Nagababu",100)))
                .andExpect(status().isBadRequest());
        }
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM finance_entries",Integer.class));
    }
    @Test void rejectsOverdraw() throws Exception{
        initialize();
        mvc.perform(post("/api/finance/entries").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(entry("finance-test-overdraw-1","WITHDRAWAL","Sasi",999999)))
            .andExpect(status().isBadRequest());
    }
    @Test void historicalSetupReconcilesReceiptsExactlyOnce() throws Exception{
        var batch=business.create(new com.hatchtracker.controller.BusinessController.BatchInput(null,new com.hatchtracker.controller.BusinessController.CustomerInput(null,"CI village","9000000018","Finance","Customer"),100,day,day,"PAID",30,null));
        var net=payments.findAllForOverview().stream().map(com.hatchtracker.entity.Payment::getReceivedAmount).reduce(java.math.BigDecimal.ZERO,java.math.BigDecimal::add);
        assertTrue(net.signum()>0);
        mvc.perform(post("/api/finance/historical-setup").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"actualBankBalance\":"+net.add(java.math.BigDecimal.ONE)+",\"confirmed\":true}")).andExpect(status().isConflict());
        mvc.perform(post("/api/finance/historical-setup").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"actualBankBalance\":"+net+",\"confirmed\":true}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.balance").value(net.doubleValue())).andExpect(jsonPath("$.opening.bankBalance").value(0)).andExpect(jsonPath("$.withdrawals").value(0));
        mvc.perform(get("/api/finance").with(user(new AdminPrincipal(owner)))).andExpect(status().isOk()).andExpect(jsonPath("$.balance").value(net.doubleValue()));
        mvc.perform(post("/api/finance/historical-setup").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"actualBankBalance\":"+net+",\"confirmed\":true}")).andExpect(status().isConflict());
        assertThrows(org.springframework.web.server.ResponseStatusException.class,()->business.deleteBatch(batch.id(),true));
    }
    @Test void financeRecoveryEventsRetainOpeningEntryAndCorrection() throws Exception{
        org.springframework.test.util.ReflectionTestUtils.setField(mirror,"enabled",true);
        try{
            initialize();
            mvc.perform(post("/api/finance/entries").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content(entry("finance-recovery-expense","EXPENSE","Nagababu",1000))).andExpect(status().isOk());
            long id=db.queryForObject("SELECT entry_id FROM finance_entries WHERE request_key='finance-recovery-expense'",Long.class);
            mvc.perform(put("/api/finance/entries/"+id).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"expectedVersion\":0,\"amount\":900,\"date\":\""+day+"\",\"reason\":\"Electricity\",\"notes\":\"\",\"correctionReason\":\"Correct amount\"}")).andExpect(status().isOk());
            var events=db.queryForList("SELECT event_type,payload FROM backup_sync_outbox WHERE aggregate_type='FINANCE' ORDER BY outbox_id");
            assertEquals(3,events.size());assertEquals("OPENING",events.get(0).get("event_type"));assertEquals("CREATED",events.get(1).get("event_type"));assertEquals("CORRECTED",events.get(2).get("event_type"));
            assertTrue(events.get(2).get("payload").toString().contains("Correct amount"));
            assertTrue(events.get(2).get("payload").toString().contains("finance-recovery-expense"));
        }finally{org.springframework.test.util.ReflectionTestUtils.setField(mirror,"enabled",false);}
    }
    @Test void rejectsStaleSettlementPreview() throws Exception{
        initialize();
        mvc.perform(post("/api/finance/settle").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"requestKey\":\"finance-stale-settlement\",\"date\":\""+day+"\",\"reserve\":0,\"confirmed\":true,\"expectedNagababu\":4000,\"expectedSasi\":5000}")).andExpect(status().isConflict());
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM finance_entries",Integer.class));
    }
    @Test void settlementRetainsReserveAndAllowsLaterDistribution() throws Exception{
        initialize();
        String path="/api/finance/settle";
        mvc.perform(post(path).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"requestKey\":\"finance-reserve-settlement\",\"date\":\""+day+"\",\"reserve\":100,\"confirmed\":true,\"expectedNagababu\":4950,\"expectedSasi\":4950}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.partners[0].remaining").value(50)).andExpect(jsonPath("$.partners[1].remaining").value(50)).andExpect(jsonPath("$.balance").value(100));
        mvc.perform(post(path).with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"requestKey\":\"finance-reserve-final\",\"date\":\""+day+"\",\"reserve\":0,\"confirmed\":true,\"expectedNagababu\":50,\"expectedSasi\":50}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.balance").value(0));
    }
    @Test void fullSettlementWritesBothPartners() throws Exception{
        initialize();
        mvc.perform(post("/api/finance/settle").with(user(new AdminPrincipal(owner))).with(csrf()).contentType("application/json").content("{\"requestKey\":\"finance-test-settlement\",\"date\":\""+day+"\",\"reserve\":0,\"confirmed\":true,\"expectedNagababu\":5000,\"expectedSasi\":5000}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.partners[0].remaining").value(0)).andExpect(jsonPath("$.partners[1].remaining").value(0));
        assertEquals(2,db.queryForObject("SELECT COUNT(*) FROM finance_entries",Integer.class));
    }
}
