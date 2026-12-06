using Microsoft.AspNetCore.Mvc;
using SmartMess.Api.Infrastructure;
using SmartMess.Business.Contracts;
using SmartMess.Business.Services;
using SmartMess.Data.Entities;

namespace SmartMess.Api.Controllers;

[ApiController, Route("api/deposits")]
public class DepositsController(DepositService deposits, SettlementService settlements) : ControllerBase
{
    [HttpGet, MembersAllowed]
    public Task<DepositListDto> List([FromQuery] LedgerQuery query) => deposits.ListAsync(query);

    [HttpGet("fund"), MembersAllowed]
    public Task<FundDto> Fund(string? month) => settlements.GetFundAsync(month);

    [HttpPost]
    public Task<DepositDto> Create(DepositRequest request) => deposits.CreateAsync(request);

    [HttpPut("{id:int}")]
    public Task<DepositDto> Update(int id, DepositRequest request) => deposits.UpdateAsync(id, request);

    [HttpDelete("{id:int}")]
    public Task Delete(int id, string? reason) => deposits.DeleteAsync(id, reason);
}

[ApiController, Route("api/payments")]
public class PaymentsController(PaymentService payments) : ControllerBase
{
    [HttpGet, MembersAllowed]
    public Task<PaymentListDto> List([FromQuery] LedgerQuery query) => payments.ListAsync(query);

    [HttpPost]
    public Task<PaymentDto> Create(PaymentRequest request) => payments.CreateAsync(request);

    [HttpPut("{id:int}")]
    public Task<PaymentDto> Update(int id, PaymentRequest request) => payments.UpdateAsync(id, request);

    [HttpDelete("{id:int}")]
    public Task Delete(int id, string? reason) => payments.DeleteAsync(id, reason);
}

[ApiController, Route("api/bills")]
public class BillsController(BillService bills) : ControllerBase
{
    [HttpGet]
    public Task<BillListDto> List(BillKind kind, string? month) => bills.ListAsync(kind, month);

    [HttpPost]
    public Task<BillDto> Create(BillRequest request) => bills.CreateAsync(request);

    [HttpPut("{id:int}")]
    public Task<BillDto> Update(int id, BillRequest request) => bills.UpdateAsync(id, request);

    [HttpDelete("{id:int}")]
    public Task Delete(int id, string? reason) => bills.DeleteAsync(id, reason);

    [HttpPost("{id:int}/payouts")]
    public Task<BillDto> Pay(int id, PayoutRequest request) => bills.AddPayoutAsync(id, request);

    [HttpDelete("payouts/{id:int}")]
    public Task DeletePayout(int id, string? reason) => bills.DeletePayoutAsync(id, reason);
}

[ApiController, Route("api/settlements")]
public class SettlementsController(SettlementService settlements, PaymentService payments) : ControllerBase
{
    [HttpGet, MembersAllowed]
    public Task<List<MonthDto>> Months() => settlements.ListMonthsAsync();

    [HttpGet("{month}")]
    public Task<SettlementDto> Get(string month) => settlements.GetAsync(month);

    [HttpGet("{month}/members/{memberId:int}"), MembersAllowed]
    public Task<StatementDto> Statement(string month, int memberId) => settlements.GetStatementAsync(month, memberId);

    [HttpPost("{month}/allocate-deposits")]
    public Task<AllocateResult> AllocateDeposits(string month) => payments.AllocateDepositsAsync(month);

    [HttpPost("{month}/close")]
    public Task<SettlementDto> Close(string month) => settlements.CloseAsync(month);

    [HttpPost("{month}/reopen")]
    public Task<SettlementDto> Reopen(string month, ReopenRequest request) => settlements.ReopenAsync(month, request.Reason);
}
