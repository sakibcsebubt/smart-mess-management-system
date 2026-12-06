FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY . .
RUN dotnet publish src/SmartMess.Api -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
RUN mkdir -p /data/files logs && chown -R app:app /data logs
ENV Files__Path=/data/files ASPNETCORE_HTTP_PORTS=5260
USER app
EXPOSE 5260
ENTRYPOINT ["dotnet", "SmartMess.Api.dll"]
